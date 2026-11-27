/**
 * Render pipeline benchmark — run it on each machine that renders final videos.
 *
 * Answers "where does render time go and what would speed it up?" with three measurements:
 *   1. Capture only: Chromium frame capture in three modes (default flags, explicit GPU flags,
 *      pure software) with 1..N parallel pages, JPEG and PNG (lossless).
 *   2. Encode only: FFmpeg encoding of the *same* captured frames with every working encoder
 *      (libx264, NVENC, QSV, AMF), with output size and SSIM vs the captured source.
 *   3. Real pipeline: capture and encode running at the same time (as render_studio.mjs does),
 *      so CPU contention between Chromium and the encoder shows up.
 * It also reports the WebGL renderer per mode and whether each mode produces the same pixels
 * as the software baseline (render determinism across machines).
 *
 * Every timing is the median of --repeat runs.
 *
 * Usage:
 *   node bench_render.mjs                 # 1080p + 4K, workers 1,2,4, repeat 3 (takes several minutes)
 *   node bench_render.mjs --quick         # 1080p only, workers 1,2, repeat 2 (smoke test, ~1-2 min)
 *   node bench_render.mjs --res 1080p --workers 1,2,4,8 --frames 180 --repeat 5 --stage my_stage.html --out bench.json
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { bundledAssetFallbacks, findChromium, findFfmpeg, startStaticServer } from './studio_common.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const FPS = 60;
const RES = {
  '1080p': { width: 1920, height: 1080 },
  '4k': { width: 3840, height: 2160 },
};

// 'default' = exactly the flags render_studio.mjs uses today.
const BASE_ARGS = ['--disable-dev-shm-usage', '--font-render-hinting=none'];
const MODES = {
  default: BASE_ARGS,
  'gpu-flags': [
    ...BASE_ARGS,
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--use-gl=angle',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
  ],
  software: [...BASE_ARGS, '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};

// Quality targets roughly comparable to libx264 -crf 17 (what render_studio.mjs uses).
const ENCODERS = [
  { name: 'libx264 medium crf17', codec: 'libx264', args: ['-c:v', 'libx264', '-preset', 'medium', '-crf', '17'] },
  { name: 'libx264 veryfast crf17', codec: 'libx264', args: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17'] },
  { name: 'h264_nvenc p5 cq19', codec: 'h264_nvenc', args: ['-c:v', 'h264_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', '19', '-b:v', '0'] },
  { name: 'hevc_nvenc p5 cq21', codec: 'hevc_nvenc', args: ['-c:v', 'hevc_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', '21', '-b:v', '0'] },
  { name: 'av1_nvenc p5 cq28', codec: 'av1_nvenc', args: ['-c:v', 'av1_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '28', '-b:v', '0'] },
  { name: 'h264_qsv gq20', codec: 'h264_qsv', args: ['-c:v', 'h264_qsv', '-preset', 'medium', '-global_quality', '20'] },
  { name: 'h264_amf cqp18', codec: 'h264_amf', args: ['-c:v', 'h264_amf', '-quality', 'quality', '-rc', 'cqp', '-qp_i', '18', '-qp_p', '20'] },
];

function parseArgs(argv) {
  const out = { res: ['1080p', '4k'], workers: [1, 2, 4], frames: 120, repeat: 3, quick: false, stage: null, out: 'bench_report.json', keep: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--res') out.res = argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    else if (a === '--workers') out.workers = argv[++i].split(',').map(Number).filter((n) => n > 0);
    else if (a === '--frames') out.frames = Number(argv[++i]);
    else if (a === '--repeat') out.repeat = Math.max(1, Number(argv[++i]));
    else if (a === '--stage') out.stage = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--quick') out.quick = true;
    else if (a === '--keep') out.keep = true;
  }
  if (out.quick) {
    out.res = ['1080p'];
    out.workers = [1, 2];
    out.frames = 30;
    out.repeat = 2;
  }
  for (const r of out.res) {
    if (!RES[r]) {
      console.error(`Unknown --res "${r}". Supported: ${Object.keys(RES).join(', ')}`);
      process.exit(1);
    }
  }
  out.workers = [...new Set(out.workers)].sort((a, b) => a - b);
  return out;
}

const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '—');
const log = (...a) => console.log(...a);
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function systemInfo(ffExe) {
  const info = {
    platform: `${os.platform()} ${os.release()}`,
    cpu: os.cpus()[0]?.model?.trim(),
    cpuThreads: os.cpus().length,
    ramGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    node: process.version,
    gpus: [],
    nvidia: null,
    ffmpeg: null,
  };
  if (process.platform === 'win32') {
    const r = spawnSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_VideoController).Name'], { encoding: 'utf8' });
    info.gpus = (r.stdout || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }
  const nv = spawnSync('nvidia-smi', ['--query-gpu=name,memory.total,memory.free,driver_version', '--format=csv,noheader'], { encoding: 'utf8' });
  if (nv.status === 0) info.nvidia = (nv.stdout || '').trim();
  const fv = spawnSync(ffExe, ['-hide_banner', '-version'], { encoding: 'utf8' });
  info.ffmpeg = (fv.stdout || '').split(/\r?\n/)[0] || null;
  return info;
}

/**
 * FFmpeg lists NVENC/QSV/AMF even without the hardware: probe with a real short encode.
 * Some drivers (seen with QSV on Iris Xe) fail intermittently on very short clips, so use 1 s and retry.
 */
function encoderWorks(ffExe, enc) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = spawnSync(
      ffExe,
      ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=1', ...enc.args, '-pix_fmt', 'yuv420p', '-f', 'null', '-'],
      { encoding: 'utf8', timeout: 30000 },
    );
    if (r.status === 0) return true;
  }
  return false;
}

const isHardware = (codec) => !codec.startsWith('lib');

/** First meaningful FFmpeg error lines (skips progress lines like "frame=  5 fps=...").  */
function ffmpegError(stderr) {
  const lines = stderr.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const errs = lines.filter((l) => !l.startsWith('frame=') && /error|invalid|failed|not supported|cannot|unable/i.test(l));
  return (errs.length ? errs.slice(0, 2) : lines.slice(-2)).join(' | ').slice(0, 300);
}

async function launch(mode) {
  const exe = findChromium();
  return chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: MODES[mode] });
}

async function openStage(browser, baseUrl, stageName, dims) {
  const context = await browser.newContext({ viewport: dims, deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    window.__STUDIO_RENDERING__ = true;
  });
  const page = await context.newPage();
  await page.goto(`${baseUrl}/${encodeURIComponent(stageName)}?render=1`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    if (!document.fonts) return;
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
  });
  return { context, page };
}

async function renderFrame(page, i, total, type) {
  await page.evaluate(
    ({ t, f, n, r }) => (typeof window.__setStudioTime === 'function' ? window.__setStudioTime(t, f, n, r) : undefined),
    { t: i / FPS, f: i, n: total, r: FPS },
  );
  return page.screenshot(type === 'png' ? { type: 'png' } : { type: 'jpeg', quality: 92 });
}

async function webglRenderer(page) {
  return page.evaluate(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'WebGL unavailable';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    } catch (e) {
      return `error: ${e.message}`;
    }
  });
}

function startEncoder(ffExe, enc, outFile) {
  const args = ['-y', '-hide_banner', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(FPS), '-i', 'pipe:0', ...enc.args, '-pix_fmt', 'yuv420p', outFile];
  const proc = spawn(ffExe, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '';
  proc.stderr.on('data', (d) => {
    err += d.toString();
  });
  const closed = new Promise((resolve) => proc.on('close', (code) => resolve({ code, err })));
  return {
    async write(buf) {
      if (!proc.stdin.write(buf)) await new Promise((r) => proc.stdin.once('drain', r));
    },
    async finish() {
      proc.stdin.end();
      return closed;
    },
  };
}

/**
 * Renders `frames` frames split across `workers` pages (frame i -> page i % workers), the way a
 * parallel renderer would. With `encoder`, frames are written to it strictly in order while capture
 * continues (real pipeline). Returns fps over the whole run (capture + encoder drain).
 */
async function runPass({ browser, baseUrl, stageName, dims, frames, workers, type, encoder, keepFrames }) {
  const pages = [];
  for (let w = 0; w < workers; w++) pages.push(await openStage(browser, baseUrl, stageName, dims));
  // Warm-up: the first screenshot of each page pays compositor setup costs.
  await Promise.all(pages.map(({ page }) => renderFrame(page, 0, frames, type)));

  const kept = keepFrames ? new Array(frames) : null;
  const pending = new Map();
  let nextToWrite = 0;
  let writeChain = Promise.resolve();
  const flush = () => {
    writeChain = writeChain.then(async () => {
      while (pending.has(nextToWrite)) {
        const buf = pending.get(nextToWrite);
        pending.delete(nextToWrite);
        nextToWrite++;
        await encoder.write(buf);
      }
    });
    return writeChain;
  };

  const t0 = performance.now();
  await Promise.all(
    pages.map(async ({ page }, w) => {
      for (let i = w; i < frames; i += workers) {
        const buf = await renderFrame(page, i, frames, type);
        if (kept) kept[i] = buf;
        if (encoder) {
          pending.set(i, buf);
          // Keep memory bounded: don't race too far ahead of the encoder.
          if (pending.size > workers * 8) await flush();
          else flush();
        }
      }
    }),
  );
  let encodeResult = null;
  if (encoder) {
    await flush();
    encodeResult = await encoder.finish();
  }
  const secs = (performance.now() - t0) / 1000;
  for (const { context } of pages) await context.close();
  if (encodeResult && encodeResult.code !== 0) {
    throw new Error(`encoder failed: ${ffmpegError(encodeResult.err)}`);
  }
  return { fps: frames / secs, frames: kept };
}

async function encodeOnly({ ffExe, enc, jpegFrames, srcMjpeg, outFile }) {
  const encoder = startEncoder(ffExe, enc, outFile);
  const t0 = performance.now();
  for (const b of jpegFrames) await encoder.write(b);
  const r = await encoder.finish();
  const secs = (performance.now() - t0) / 1000;
  if (r.code !== 0) return { ok: false, error: ffmpegError(r.err) };
  return { ok: true, fps: jpegFrames.length / secs, outFile, srcMjpeg };
}

function ssimAndSize(ffExe, outFile, srcMjpeg) {
  const s = spawnSync(ffExe, ['-hide_banner', '-i', outFile, '-f', 'mjpeg', '-r', String(FPS), '-i', srcMjpeg, '-lavfi', '[0:v][1:v]ssim', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const m = /All:([0-9.]+)/.exec(s.stderr || '');
  return { ssim: m ? Number(m[1]) : null, sizeKb: fs.statSync(outFile).size / 1024 };
}

function printTable(headers, rows) {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join('  ');
  log(line(headers));
  log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const r of rows) log(line(r));
}

async function main() {
  const args = parseArgs(process.argv);
  const ff = findFfmpeg();
  if (!ff.isFull) {
    console.error('Full FFmpeg is required for the benchmark (Playwright ffmpeg only supports VP8). Install: winget install Gyan.FFmpeg');
    process.exit(1);
  }

  const stagePath = path.resolve(args.stage || path.join(__dirname, 'studio_stage_template.html'));
  const stageName = path.basename(stagePath);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'vmd-bench-'));
  // Reports are meant to be committed/shared: keep local paths (and usernames) out of them.
  const report = { date: new Date().toISOString(), options: { ...args, out: path.basename(args.out) }, system: systemInfo(ff.exe), stage: stageName, results: {} };

  log('== System ==');
  log(`CPU: ${report.system.cpu} (${report.system.cpuThreads} threads), RAM ${report.system.ramGb} GB`);
  log(`GPU: ${report.system.gpus.join(' | ') || 'unknown'}`);
  log(`NVIDIA: ${report.system.nvidia || 'nvidia-smi not found'}`);
  log(`FFmpeg: ${report.system.ffmpeg}`);

  const available = ENCODERS.filter((e) => encoderWorks(ff.exe, e));
  report.encodersAvailable = available.map((e) => e.name);
  log(`Working encoders: ${report.encodersAvailable.join(', ')}`);
  log(`Timings: median of ${args.repeat} run(s)\n`);

  const { server, baseUrl } = await startStaticServer(path.dirname(stagePath), {
    defaultFile: stageName,
    fallbackFiles: bundledAssetFallbacks(__dirname),
  });
  const browsers = {};
  for (const m of Object.keys(MODES)) browsers[m] = await launch(m);

  const timed = async (label, fn) => {
    process.stdout.write(`${label} ... `);
    const runs = [];
    for (let k = 0; k < args.repeat; k++) runs.push((await fn()).fps);
    const v = median(runs);
    log(`${fmt(v)} fps${args.repeat > 1 ? `  (runs: ${runs.map((x) => fmt(x)).join(', ')})` : ''}`);
    return v;
  };

  try {
    // ---- WebGL renderer per mode + pixel determinism vs the software baseline ----
    log('== Chromium modes ==');
    report.modes = {};
    const probe = {};
    for (const m of Object.keys(MODES)) {
      const { context, page } = await openStage(browsers[m], baseUrl, stageName, RES['1080p']);
      probe[m] = await renderFrame(page, 60, 120, 'png');
      report.modes[m] = { webgl: await webglRenderer(page) };
      await context.close();
    }
    for (const m of Object.keys(MODES)) {
      report.modes[m].samePixelsAsSoftware = probe[m].equals(probe.software);
      log(`${m.padEnd(10)} WebGL: ${report.modes[m].webgl}`);
      log(`${''.padEnd(10)} same pixels as software: ${report.modes[m].samePixelsAsSoftware ? 'yes' : 'NO'}`);
    }
    log('');

    for (const resKey of args.res) {
      const dims = RES[resKey];
      const frames = resKey === '4k' ? Math.max(20, Math.round(args.frames / 2)) : args.frames;
      const r = (report.results[resKey] = { frames, capture: [], encode: [], pipeline: [] });
      log(`== ${resKey} (${dims.width}x${dims.height}, ${frames} frames) ==`);

      // ---- 1. capture only ----
      for (const mode of Object.keys(MODES)) {
        for (const w of args.workers) {
          const fps = await timed(`capture ${mode} x${w} jpeg`, () =>
            runPass({ browser: browsers[mode], baseUrl, stageName, dims, frames, workers: w, type: 'jpeg' }),
          );
          r.capture.push({ mode, workers: w, type: 'jpeg', fps });
        }
      }
      // Lossless (PNG) capture cost, default mode only.
      for (const w of [args.workers[0], args.workers[args.workers.length - 1]].filter((v, i, a) => a.indexOf(v) === i)) {
        const fps = await timed(`capture default x${w} png`, () =>
          runPass({ browser: browsers.default, baseUrl, stageName, dims, frames, workers: w, type: 'png' }),
        );
        r.capture.push({ mode: 'default', workers: w, type: 'png', fps });
      }

      // ---- 2. encode only (identical source frames for every encoder) ----
      const src = await runPass({ browser: browsers.default, baseUrl, stageName, dims, frames, workers: 1, type: 'jpeg', keepFrames: true });
      const srcMjpeg = path.join(work, `src_${resKey}.mjpeg`);
      fs.writeFileSync(srcMjpeg, Buffer.concat(src.frames));
      for (const [ei, enc] of available.entries()) {
        const outFile = path.join(work, `enc_${resKey}_${ei}.mp4`);
        let failed = null;
        const fps = await timed(`encode ${enc.name}`, async () => {
          const e = await encodeOnly({ ffExe: ff.exe, enc, jpegFrames: src.frames, srcMjpeg, outFile });
          if (!e.ok) failed = e.error;
          return { fps: e.ok ? e.fps : NaN };
        });
        const q = failed ? { ssim: null, sizeKb: null } : ssimAndSize(ff.exe, outFile, srcMjpeg);
        if (!failed) log(`   size ${fmt(q.sizeKb, 0)} KB, SSIM ${q.ssim ?? '—'}`);
        r.encode.push({ name: enc.name, codec: enc.codec, ok: !failed, error: failed, fps, ...q });
      }

      // ---- 3. real pipeline: capture + encode concurrently (default mode) ----
      const pipeWorkers = [args.workers[0], args.workers[args.workers.length - 1]].filter((v, i, a) => a.indexOf(v) === i);
      for (const enc of available) {
        if (!r.encode.find((e) => e.name === enc.name)?.ok) continue;
        for (const w of pipeWorkers) {
          const outFile = path.join(work, `pipe_${resKey}_${enc.codec}_${w}.mp4`);
          try {
            const fps = await timed(`pipeline default x${w} -> ${enc.name}`, () =>
              runPass({
                browser: browsers.default, baseUrl, stageName, dims, frames, workers: w, type: 'jpeg',
                encoder: startEncoder(ff.exe, enc, outFile),
              }),
            );
            r.pipeline.push({ encoder: enc.name, codec: enc.codec, workers: w, fps });
          } catch (err) {
            // Intermittent driver failures are a result too: record them instead of aborting the run.
            log(`FAILED (${err.message})`);
            r.pipeline.push({ encoder: enc.name, codec: enc.codec, workers: w, fps: NaN, error: err.message });
          }
        }
      }
      log('');
    }
  } finally {
    for (const b of Object.values(browsers)) await b.close();
    server.close();
  }

  // ---- summary & recommendation ----
  log('==================== SUMMARY ====================');
  report.recommendation = {};
  for (const [resKey, r] of Object.entries(report.results)) {
    const modes = Object.keys(MODES);
    log(`\n[${resKey}] capture only (fps, jpeg)`);
    printTable(['pages', ...modes], args.workers.map((w) => [w, ...modes.map((m) => fmt(r.capture.find((c) => c.mode === m && c.workers === w && c.type === 'jpeg')?.fps))]));
    const png = r.capture.filter((c) => c.type === 'png');
    if (png.length) log(`lossless PNG capture (default): ${png.map((c) => `x${c.workers} ${fmt(c.fps)} fps`).join(', ')}`);

    log(`\n[${resKey}] encode only`);
    printTable(['encoder', 'fps', 'size KB', 'SSIM'], r.encode.map((e) => [e.name, e.ok ? fmt(e.fps) : 'fail', e.ok ? fmt(e.sizeKb, 0) : '—', e.ok ? (e.ssim ?? '—') : '—']));

    log(`\n[${resKey}] real pipeline (capture + encode at once, default mode)`);
    printTable(['encoder', ...[...new Set(r.pipeline.map((p) => p.workers))].map((w) => `x${w} fps`)], [...new Set(r.pipeline.map((p) => p.encoder))].map((name) => [
      name,
      ...[...new Set(r.pipeline.map((p) => p.workers))].map((w) => fmt(r.pipeline.find((p) => p.encoder === name && p.workers === w)?.fps)),
    ]));

    // Recommendation
    const bestOf = (xs) => {
      const ok = xs.filter((x) => Number.isFinite(x.fps));
      return ok.length ? ok.reduce((a, b) => (b.fps > a.fps ? b : a)) : { fps: NaN };
    };
    const cap1 = r.capture.find((c) => c.mode === 'default' && c.workers === args.workers[0] && c.type === 'jpeg')?.fps;
    const capBest = bestOf(r.capture.filter((c) => c.type === 'jpeg'));
    const capDefaultMaxW = r.capture.find((c) => c.mode === 'default' && c.workers === args.workers[args.workers.length - 1] && c.type === 'jpeg')?.fps;
    const pipeX264 = bestOf(r.pipeline.filter((p) => p.encoder === 'libx264 medium crf17'));
    const pipeHw = bestOf(r.pipeline.filter((p) => isHardware(p.codec)));
    const x264 = r.encode.find((e) => e.ok && e.name === 'libx264 medium crf17');
    const hwEnc = r.encode.find((e) => e.name === pipeHw.encoder);
    const rec = {
      captureSinglePageFps: cap1,
      bestCapture: capBest,
      libx264MediumBestPipeline: pipeX264,
      // Share of capture throughput lost when the encoder runs at the same time (CPU contention).
      contentionLoss: Number.isFinite(capDefaultMaxW) && Number.isFinite(pipeX264.fps) ? 1 - pipeX264.fps / capDefaultMaxW : null,
      bestHardwarePipeline: Number.isFinite(pipeHw.fps) ? pipeHw : null,
      hardwareGainOverLibx264: Number.isFinite(pipeHw.fps) ? pipeHw.fps / pipeX264.fps : null,
      hardwareSsimLoss: x264 && hwEnc ? x264.ssim - hwEnc.ssim : null,
    };
    report.recommendation[resKey] = rec;

    log(`\n[${resKey}] recommendation`);
    log(`  • Parallel pages: capture goes from ${fmt(cap1)} fps (1 page) to ${fmt(capBest.fps)} fps (${capBest.mode} x${capBest.workers}).`);
    if (capBest.mode !== 'default') log(`    '${capBest.mode}' was fastest; check its pixel-determinism line above before making it the default.`);
    if (rec.contentionLoss !== null) {
      log(`  • With libx264 medium running alongside, ${fmt(capDefaultMaxW)} fps of capture drops to ${fmt(pipeX264.fps)} fps ` +
        `(${fmt(rec.contentionLoss * 100, 0)}% lost to CPU contention).`);
    }
    if (!rec.bestHardwarePipeline) {
      log('  • No working hardware encoder on this machine.');
    } else if (rec.hardwareGainOverLibx264 > 1.15) {
      log(`  • ${pipeHw.encoder} x${pipeHw.workers} = ${fmt(pipeHw.fps)} fps end-to-end, ${fmt(rec.hardwareGainOverLibx264, 2)}x libx264 medium; ` +
        `SSIM loss ${fmt(rec.hardwareSsimLoss, 4)}. Worth adding as --hw (previews at least; finals after visual check).`);
    } else {
      log(`  • Best hardware encoder (${pipeHw.encoder}) is not meaningfully faster end-to-end (${fmt(rec.hardwareGainOverLibx264, 2)}x); keep libx264.`);
    }
  }

  const outPath = path.resolve(args.out);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  log(`\nReport: ${outPath}`);
  if (args.keep) log(`Work dir kept: ${work}`);
  else fs.rmSync(work, { recursive: true, force: true });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
