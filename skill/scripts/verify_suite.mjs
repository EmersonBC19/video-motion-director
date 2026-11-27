/**
 * End-to-end smoke suite for the Video Motion Director scripts.
 * Runs every CLI in a throwaway temp directory and checks exit codes + outputs
 * (and stream specs via ffprobe when a full FFmpeg build is available).
 *
 * Usage:
 *   node verify_suite.mjs          # run all checks, delete temp dir on success
 *   node verify_suite.mjs --keep   # keep the temp dir for inspection
 *   npm test                       # same as the first form
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { findFfmpeg } from './studio_common.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const keep = process.argv.includes('--keep');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'vmd-verify-'));
const results = [];

function run(script, args) {
  const r = spawnSync(process.execPath, [path.join(__dirname, script), ...args], {
    cwd: work,
    encoding: 'utf8',
    timeout: 240000,
  });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}

function check(name, fn) {
  const t0 = Date.now();
  try {
    fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`PASS  ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - t0 });
    console.log(`FAIL  ${name}\n      ${String(err.message).split('\n').join('\n      ')}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function expectOk(r, what) {
  assert(r.code === 0, `${what} exited ${r.code}:\n${r.out.trim().slice(-1200)}`);
}

const w = (...p) => path.join(work, ...p);

let ffprobe = null;
try {
  const ff = findFfmpeg();
  if (ff.isFull) {
    const cand = path.join(path.dirname(ff.exe), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
    if (fs.existsSync(cand)) ffprobe = cand;
  }
} catch {
  // no ffmpeg at all: render checks will fail and report it
}

function probe(file) {
  if (!ffprobe) return null;
  const r = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height', '-of', 'json', file], {
    encoding: 'utf8',
  });
  return JSON.parse(r.stdout || '{}').streams || [];
}

// ---------- fixtures ----------
fs.writeFileSync(
  w('cues.json'),
  JSON.stringify({
    ambient: true,
    bpm: 120,
    pulse: true,
    cues: ['sub', 'click', 'snap', 'pop', 'chime', 'whoosh', 'riser', 'type'].map((type, i) => ({ t: 0.1 + i * 0.2, type, pan: i % 2 ? 0.5 : -0.5 })),
  }),
);
fs.copyFileSync(path.join(__dirname, 'studio_stage_template.html'), w('stage.html'));
fs.writeFileSync(
  w('page.html'),
  '<html><body style="margin:0;font-family:sans-serif"><nav id="nav" style="height:60px;background:#222;color:#fff">Nav</nav>' +
    '<div id="card" style="margin:40px;padding:20px;width:300px;background:#eef">Card <button id="btn">Go</button></div></body></html>',
);

// ---------- synth_sfx ----------
check('synth_sfx: all cue types + bpm/pan', () => {
  const r = run('synth_sfx.mjs', ['--cues', 'cues.json', '--duration', '2', '--out', 'sfx.wav']);
  expectOk(r, 'synth_sfx');
  const size = fs.statSync(w('sfx.wav')).size;
  assert(size === 44 + 2 * 48000 * 4, `unexpected WAV size ${size}`);
});

check('synth_sfx: missing cue file fails', () => {
  const r = run('synth_sfx.mjs', ['--cues', 'nope.json', '--duration', '1', '--out', 'x.wav']);
  assert(r.code !== 0, 'expected non-zero exit for missing cue file');
});

// ---------- render_studio ----------
check('render_studio: batch 16:9 + 9:16 with sfx/bgm/voiceover', () => {
  const r = run('render_studio.mjs', [
    '--stage', 'stage.html', '--out', 'out/promo.mp4', '--batch-aspects', '16:9,9:16',
    '--fps', '30', '--duration', '1', '--audio', 'sfx.wav', '--bgm', 'sfx.wav', '--voiceover', 'sfx.wav', '--previews', '15',
  ]);
  expectOk(r, 'render_studio');
  assert(!/PAGE (ERROR|EXCEPTION)/.test(r.out), `stage reported errors:\n${r.out}`);
  for (const [tag, wd, ht] of [['16x9', 1920, 1080], ['9x16', 1080, 1920]]) {
    const file = w('out', `promo_${tag}.mp4`);
    assert(fs.existsSync(file), `missing ${file}`);
    assert(fs.existsSync(w('out', `previews_${tag}`, 'preview_f0015.png')), `missing preview for ${tag}`);
    const s = probe(file);
    if (s) {
      const v = s.find((x) => x.codec_type === 'video');
      assert(v && v.codec_name === 'h264' && v.width === wd && v.height === ht, `${tag}: bad video stream ${JSON.stringify(v)}`);
      assert(s.some((x) => x.codec_type === 'audio' && x.codec_name === 'aac'), `${tag}: no AAC audio stream`);
    }
  }
});

check('render_studio: lossless 1:1', () => {
  const r = run('render_studio.mjs', ['--stage', 'stage.html', '--out', 'out/ll.mp4', '--aspect', '1:1', '--lossless', '--fps', '30', '--duration', '0.5']);
  expectOk(r, 'render_studio --lossless');
  assert(/lossless-png/.test(r.out), 'output does not report lossless-png');
});

check('render_studio: bundled fonts load (Inter + JetBrains Mono)', () => {
  // A stage that reports whether the bundled faces actually loaded via the fallback server.
  const probeStage = fs.readFileSync(w('stage.html'), 'utf8').replace(
    '</body>',
    `<script>
      window.addEventListener('load', async () => {
        await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
        const ok = ['Inter', 'JetBrains Mono'].every((fam) => [...document.fonts].some((f) => f.family.replace(/["']/g, '') === fam && f.status === 'loaded'));
        if (!ok) console.error('FONT_CHECK_FAILED');
      });
    </script></body>`,
  );
  fs.writeFileSync(w('fontstage.html'), probeStage);
  const r = run('render_studio.mjs', ['--stage', 'fontstage.html', '--out', 'out/font.mp4', '--fps', '10', '--duration', '0.3']);
  expectOk(r, 'render_studio font check');
  assert(!/FONT_CHECK_FAILED/.test(r.out), 'bundled fonts did not load');
});

check('render_studio: missing audio file fails', () => {
  const r = run('render_studio.mjs', ['--stage', 'stage.html', '--out', 'out/x.mp4', '--duration', '0.2', '--audio', 'nope.wav']);
  assert(r.code !== 0, 'expected non-zero exit for missing audio');
});

// ---------- export_prototype ----------
check('export_prototype: single-file HTML inlines kit + fonts', () => {
  const r = run('export_prototype.mjs', ['--stage', 'stage.html', '--out', 'proto/prototype.html']);
  expectOk(r, 'export_prototype');
  const html = fs.readFileSync(w('proto', 'prototype.html'), 'utf8');
  assert(!/<script[^>]*src=["'](\.\/)?studio_kit\.js["'][^>]*>\s*<\/script>/.test(html), 'studio_kit.js script tag was not inlined');
  assert(/window\.StudioKit|globalScope\.StudioKit/.test(html), 'StudioKit code missing from bundle');
  assert(!/url\(['"]?\.\/fonts\//.test(html) && /data:font\/woff2;base64,/.test(html), 'fonts were not inlined');
});

// ---------- capture_screen ----------
check('capture_screen: --html --layers --record-video (no plan)', () => {
  const r = run('capture_screen.mjs', ['--html', 'page.html', '--layers', '#nav,#card', '--record-video', '--out-dir', 'cap']);
  expectOk(r, 'capture_screen');
  const layers = JSON.parse(fs.readFileSync(w('cap', 'dom_layers.json'), 'utf8')).layers;
  assert(layers.length === 2, `expected 2 layers, got ${layers.length}: ${layers.map((l) => l.name).join(', ')}`);
  for (const f of ['main.png', 'cursor_track.json', 'layer_nav.png', 'layer_card.png', 'recording.webm']) {
    assert(fs.existsSync(w('cap', f)), `missing cap/${f}`);
  }
  const png = fs.readFileSync(w('cap', 'main.png'));
  const pngW = png.readUInt32BE(16);
  const pngH = png.readUInt32BE(20);
  assert(pngW === 2560 && pngH === 1520, `main.png should be @2x 2560x1520, got ${pngW}x${pngH}`);
  const s = probe(w('cap', 'recording.webm'));
  if (s) {
    const v = s.find((x) => x.codec_type === 'video');
    assert(v && v.width === 2560 && v.height === 1520, `recording should be @2x 2560x1520, got ${v?.width}x${v?.height}`);
  }
});

// ---------- summary ----------
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed${ffprobe ? '' : ' (ffprobe not found: stream specs not checked)'}`);
if (failed.length || keep) {
  console.log(`Work dir kept: ${work}`);
} else {
  fs.rmSync(work, { recursive: true, force: true });
}
process.exit(failed.length ? 1 : 0);
