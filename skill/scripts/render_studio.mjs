/**
 * Deterministic 60fps Studio Compositor (Chromium + FFmpeg)
 * Drives an HTML/CSS/SVG/WebGL stage frame-by-frame via window.__setStudioTime(t, frame, total, fps),
 * pipes JPEG or lossless PNG (--lossless) frames into FFmpeg, mixes SFX + looping BGM + Voiceover
 * with automatic FFmpeg sidechain ducking, and supports batch multi-aspect rendering (--batch-aspects).
 *
 * Usage:
 *   node render_studio.mjs --stage stage.html --out demo.mp4 --aspect 16:9 --fps 60 --duration 15 --audio audio.wav --previews "30,180,450"
 *   node render_studio.mjs --stage stage.html --out demo.mp4 --batch-aspects "16:9,9:16,1:1" --lossless --bgm music.mp3 --voiceover vo.wav
 */

import * as fs from 'fs';
import * as path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { ASPECT_MAP, bundledAssetFallbacks, findChromium, findFfmpeg, startStaticServer } from './studio_common.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

function parseArgs(argv) {
  const out = {
    fps: 60,
    width: 1920,
    height: 1080,
    aspect: null,
    batchAspects: [],
    preset: null,
    safeZones: false,
    lossless: false,
    duration: 10,
    crf: 17,
    hasCrf: false,
    hasW: false,
    hasH: false,
    bgmDb: null,
    motionBlur: false,
    previews: [],
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--stage') out.stage = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--fps') out.fps = Number(argv[++i]);
    else if (a === '--width') { out.width = Number(argv[++i]); out.hasW = true; }
    else if (a === '--height') { out.height = Number(argv[++i]); out.hasH = true; }
    else if (a === '--aspect') out.aspect = argv[++i];
    else if (a === '--batch-aspects') {
      out.batchAspects = argv[++i].split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    } else if (a === '--preset') out.preset = argv[++i];
    else if (a === '--safe-zones') out.safeZones = true;
    else if (a === '--lossless') out.lossless = true;
    else if (a === '--duration') out.duration = Number(argv[++i]);
    else if (a === '--crf') { out.crf = Number(argv[++i]); out.hasCrf = true; }
    else if (a === '--audio') out.audio = argv[++i];
    else if (a === '--bgm') out.bgm = argv[++i];
    else if (a === '--bgm-db') out.bgmDb = Number(argv[++i]);
    else if (a === '--voiceover') out.voiceover = argv[++i];
    else if (a === '--preview-dir') out.previewDir = argv[++i];
    else if (a === '--previews') {
      out.previews = argv[++i]
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0);
    } else if (a === '--motion-blur') out.motionBlur = true;
  }

  if (out.lossless && !out.hasCrf) out.crf = 14;
  if (!out.stage || !out.out) {
    console.error('Missing required --stage <path> and --out <path>');
    process.exit(1);
  }
  for (const asp of out.batchAspects) {
    if (!ASPECT_MAP[asp]) {
      console.error(`Unknown aspect "${asp}" in --batch-aspects. Supported: ${Object.keys(ASPECT_MAP).join(', ')}`);
      process.exit(1);
    }
  }
  if (out.aspect && !ASPECT_MAP[out.aspect.toLowerCase()]) {
    console.error(`Unknown --aspect "${out.aspect}". Supported: ${Object.keys(ASPECT_MAP).join(', ')}`);
    process.exit(1);
  }
  return out;
}

function buildFfmpegArgs({ ff, args, outPath }) {
  const codecIn = args.lossless ? 'png' : 'mjpeg';
  const ffArgs = ['-y', '-f', 'image2pipe', '-vcodec', codecIn, '-r', String(args.fps), '-i', 'pipe:0'];

  const sfxPath = ff.isFull && args.audio ? path.resolve(args.audio) : null;
  const bgmPath = ff.isFull && args.bgm ? path.resolve(args.bgm) : null;
  const voPath = ff.isFull && args.voiceover ? path.resolve(args.voiceover) : null;
  const hasComplexAudio = Boolean(bgmPath || voPath);

  let nextIdx = 1;
  let sfxIdx = null;
  let bgmIdx = null;
  let voIdx = null;
  if (sfxPath) { ffArgs.push('-i', sfxPath); sfxIdx = nextIdx++; }
  if (bgmPath) { ffArgs.push('-stream_loop', '-1', '-i', bgmPath); bgmIdx = nextIdx++; }
  if (voPath) { ffArgs.push('-i', voPath); voIdx = nextIdx++; }

  if (!ff.isFull) {
    ffArgs.push(
      '-c:v', 'libvpx', '-b:v', '8M', '-crf', '8',
      '-deadline', 'realtime', '-cpu-used', '4', '-threads', '4',
      '-pix_fmt', 'yuv420p', outPath,
    );
    return { ffArgs, hasAudio: false };
  }

  const dur = args.duration.toFixed(3);
  const bgmDb = args.bgmDb !== null ? args.bgmDb : (voPath ? -20 : -17);
  const fadeD = Math.min(1.0, args.duration * 0.25).toFixed(2);
  const fadeSt = Math.max(0, args.duration - Number(fadeD)).toFixed(2);

  if (hasComplexAudio) {
    const filters = [];
    const mixInputs = [];
    let videoMap = '0:v:0';
    if (args.motionBlur) {
      filters.push("[0:v]tmix=frames=2:weights='3 1'[vout]");
      videoMap = '[vout]';
    }
    if (sfxIdx !== null) {
      filters.push(`[${sfxIdx}:a]apad=whole_dur=${dur},atrim=0:${dur},asetpts=PTS-STARTPTS[sfx]`);
      mixInputs.push('[sfx]');
    }
    if (bgmIdx !== null) {
      filters.push(`[${bgmIdx}:a]atrim=0:${dur},asetpts=PTS-STARTPTS,afade=t=out:st=${fadeSt}:d=${fadeD},volume=${bgmDb}dB[bgm]`);
    }
    if (voIdx !== null) {
      filters.push(`[${voIdx}:a]apad=whole_dur=${dur},atrim=0:${dur},asetpts=PTS-STARTPTS[vo_full]`);
      if (bgmIdx !== null) {
        filters.push('[vo_full]asplit=2[vo][vo_sc]');
        filters.push('[bgm][vo_sc]sidechaincompress=threshold=0.03:ratio=4:attack=40:release=350[bgm_ducked]');
        mixInputs.push('[bgm_ducked]', '[vo]');
      } else {
        mixInputs.push('[vo_full]');
      }
    } else if (bgmIdx !== null) {
      mixInputs.push('[bgm]');
    }

    if (mixInputs.length === 1) {
      filters.push(`${mixInputs[0]}alimiter=limit=0.95[aout]`);
    } else {
      filters.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0,alimiter=limit=0.95[aout]`);
    }

    ffArgs.push(
      '-filter_complex', filters.join(';'),
      '-map', videoMap, '-map', '[aout]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', String(args.crf), '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-shortest',
      '-movflags', '+faststart', outPath,
    );
    return { ffArgs, hasAudio: true };
  }

  if (args.motionBlur) {
    ffArgs.push('-vf', "tmix=frames=2:weights='3 1'");
  }
  ffArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', String(args.crf), '-pix_fmt', 'yuv420p');
  if (sfxIdx !== null) {
    ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  }
  ffArgs.push('-movflags', '+faststart', outPath);
  return { ffArgs, hasAudio: sfxIdx !== null };
}

async function renderPass({ browser, baseUrl, stageName, ff, args, width, height, aspect, outPath, previewDir }) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (args.previews.length) fs.mkdirSync(previewDir, { recursive: true });

  let finalOut = outPath;
  if (!ff.isFull && finalOut.toLowerCase().endsWith('.mp4')) {
    finalOut = finalOut.replace(/\.mp4$/i, '.webm');
    console.warn(`WARN: Playwright bundled FFmpeg only supports VP8 WebM; switching output to ${finalOut}`);
  }

  const totalFrames = Math.max(1, Math.round(args.fps * args.duration));
  const previewSet = new Set(args.previews);
  const { ffArgs, hasAudio } = buildFfmpegArgs({ ff, args, outPath: finalOut });

  const proc = spawn(ff.exe, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  const procClosed = new Promise((resolve) => proc.once('close', resolve));
  let ffErr = '';
  proc.stderr.on('data', (d) => { ffErr += d.toString(); });

  const tStart = Date.now();
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => {
    window.__STUDIO_RENDERING__ = true;
  });

  try {
    const page = await context.newPage();
    // Surface stage warnings/errors (e.g. StudioKit.syncVideo timeouts) instead of failing silently.
    const tag = aspect ? ` [${aspect}]` : '';
    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'warning' || type === 'error') console.warn(`PAGE ${type.toUpperCase()}${tag}: ${msg.text()}`);
    });
    page.on('pageerror', (err) => console.warn(`PAGE EXCEPTION${tag}: ${err.message}`));
    const qs = new URLSearchParams({ render: '1' });
    if (aspect) qs.set('aspect', aspect);
    if (args.preset) qs.set('preset', args.preset);
    if (args.safeZones) qs.set('safeZones', '1');
    await page.goto(`${baseUrl}/${encodeURIComponent(stageName)}?${qs.toString()}`, { waitUntil: 'networkidle' });
    // Force every declared @font-face to load (not just glyphs already on screen) so text
    // revealed later in the timeline never renders with a fallback font.
    await page.evaluate(async () => {
      if (!document.fonts) return;
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
      await document.fonts.ready;
    });

    for (let i = 0; i < totalFrames; i++) {
      const t = i / args.fps;
      await page.evaluate(
        ({ tVal, frameVal, totalVal, fpsVal }) => {
          if (typeof window.__setStudioTime === 'function') {
            return window.__setStudioTime(tVal, frameVal, totalVal, fpsVal);
          }
        },
        { tVal: t, frameVal: i, totalVal: totalFrames, fpsVal: args.fps },
      );

      if (previewSet.has(i)) {
        const prevPath = path.join(previewDir, `preview_f${String(i).padStart(4, '0')}.png`);
        await page.screenshot({ path: prevPath, type: 'png' });
        const textIssues = await page.evaluate(() => window.StudioKit?.checkTextBounds?.() || []);
        if (textIssues.length) {
          console.warn(`WARN [frame ${i}] text overflow:`, JSON.stringify(textIssues));
        }
      }

      const frameBuf = await page.screenshot(args.lossless ? { type: 'png' } : { type: 'jpeg', quality: 92 });
      if (!proc.stdin.write(frameBuf)) {
        await new Promise((resolve) => proc.stdin.once('drain', resolve));
      }

      if ((i + 1) % (args.fps * 5) === 0 || i + 1 === totalFrames) {
        const pct = (((i + 1) / totalFrames) * 100).toFixed(0);
        console.log(`Progress${aspect ? ` [${aspect}]` : ''}: ${i + 1}/${totalFrames} frames (${pct}%)`);
      }
    }
  } finally {
    await context.close();
    proc.stdin.end();
  }

  const exitCode = await procClosed;
  if (exitCode !== 0) {
    console.error(`FFmpeg failed (${exitCode}):\n${ffErr}`);
    process.exit(exitCode || 1);
  }

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
  const sizeMb = (fs.statSync(finalOut).size / (1024 * 1024)).toFixed(2);
  console.log(
    `OK: ${finalOut} (${sizeMb} MB, ${width}x${height}, ${totalFrames} frames @ ${args.fps}fps, ` +
    `${args.lossless ? 'lossless-png' : 'mjpeg'}, audio=${Boolean(hasAudio)}, ${elapsed}s)`,
  );
  return finalOut;
}

async function main() {
  const args = parseArgs(process.argv);
  const stagePath = path.resolve(args.stage);
  const stageDir = path.dirname(stagePath);
  const stageName = path.basename(stagePath);
  const baseOut = path.resolve(args.out);
  const basePreviewDir = args.previewDir ? path.resolve(args.previewDir) : path.dirname(baseOut);

  for (const [label, filePath] of [['Audio', args.audio], ['BGM', args.bgm], ['Voiceover', args.voiceover]]) {
    if (filePath && !fs.existsSync(filePath)) {
      console.error(`${label} file not found: ${path.resolve(filePath)}`);
      process.exit(1);
    }
  }

  const ff = findFfmpeg();
  if ((args.audio || args.bgm || args.voiceover) && !ff.isFull) {
    console.warn('WARN: Playwright bundled FFmpeg cannot mux audio; rendering without audio. Install full FFmpeg (winget install Gyan.FFmpeg).');
  }

  const jobs = [];
  if (args.batchAspects.length) {
    const parsed = path.parse(baseOut);
    for (const asp of args.batchAspects) {
      const spec = ASPECT_MAP[asp];
      const tag = asp.replace(/[^a-zA-Z0-9]+/g, 'x');
      jobs.push({
        aspect: asp,
        width: spec.width,
        height: spec.height,
        outPath: path.join(parsed.dir, `${parsed.name}_${tag}${parsed.ext || '.mp4'}`),
        previewDir: path.join(basePreviewDir, `previews_${tag}`),
      });
    }
  } else {
    const asp = args.aspect ? args.aspect.toLowerCase() : null;
    const spec = asp ? ASPECT_MAP[asp] : null;
    jobs.push({
      aspect: asp,
      width: args.hasW ? args.width : (spec?.width || args.width),
      height: args.hasH ? args.height : (spec?.height || args.height),
      outPath: baseOut,
      previewDir: basePreviewDir,
    });
  }

  const chromiumExe = findChromium();
  const browser = await chromium.launch({
    ...(chromiumExe ? { executablePath: chromiumExe } : {}),
    args: ['--disable-dev-shm-usage', '--font-render-hinting=none'],
  });
  const { server, baseUrl } = await startStaticServer(stageDir, {
    defaultFile: stageName,
    fallbackFiles: bundledAssetFallbacks(__dirname),
  });

  try {
    for (const job of jobs) {
      await renderPass({ browser, baseUrl, stageName, ff, args, ...job });
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
