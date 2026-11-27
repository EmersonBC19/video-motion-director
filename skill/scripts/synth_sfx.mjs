/**
 * Zero-dependency procedural SFX, BPM pulse & stereo ambient synthesizer in pure Node.js.
 * Reads a UTF-8 (or BOM UTF-8) cue JSON file and writes a 48kHz 16-bit stereo WAV file.
 * Supports constant-power stereo panning (pan: -1..1), BPM beat quantization, and cues:
 *   click, type, pop, whoosh, sub, snap, chime, riser
 *
 * Usage:
 *   node synth_sfx.mjs --cues cues.json --duration 15 --out audio.wav [--bpm 120]
 */

import * as fs from 'fs';
import * as path from 'path';

const SR = 48000;

function parseArgs(argv) {
  const out = { duration: 10, bpm: 0 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--cues') out.cues = argv[++i];
    else if (a === '--duration') out.duration = Number(argv[++i]);
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--bpm') out.bpm = Number(argv[++i]);
  }
  if (!out.out || !(out.duration > 0)) {
    console.error('Usage: node synth_sfx.mjs --duration <sec> --out audio.wav [--cues cues.json] [--bpm 120]');
    process.exit(1);
  }
  return out;
}

function makeRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function panGains(pan = 0) {
  const p = Math.max(-1, Math.min(1, Number(pan) || 0));
  const theta = ((p + 1) * 0.5) * (Math.PI / 2);
  return [Math.cos(theta) * Math.SQRT2, Math.sin(theta) * Math.SQRT2];
}

function addStereoSample(left, right, idx, val, gL, gR) {
  if (idx >= 0 && idx < left.length) {
    left[idx] += val * gL;
    right[idx] += val * gR;
  }
}

function synthClick(left, right, t0, gain, pan) {
  const [gL, gR] = panGains(pan);
  const n = Math.floor(0.045 * SR);
  const start = Math.floor(t0 * SR);
  const rng = makeRng(Math.floor(t0 * 1000) + 17);
  for (let i = 0; i < n; i++) {
    const dt = i / SR;
    const env = Math.exp(-dt * 155);
    const freq = 1450 * Math.exp(-dt * 45) + 280;
    const tone = Math.sin(2 * Math.PI * freq * dt) * 0.72 + (rng() * 2 - 1) * 0.28 * Math.exp(-dt * 260);
    addStereoSample(left, right, start + i, tone * env * gain * 0.48, gL, gR);
  }
}

function synthSnap(left, right, t0, gain, pan) {
  const [gL, gR] = panGains(pan);
  const n = Math.floor(0.022 * SR);
  const start = Math.floor(t0 * SR);
  const rng = makeRng(Math.floor(t0 * 1000) + 31);
  for (let i = 0; i < n; i++) {
    const dt = i / SR;
    const env = Math.exp(-dt * 280);
    const freq = 2200 * Math.exp(-dt * 110) + 420;
    const tone = Math.sin(2 * Math.PI * freq * dt) * 0.65 + (rng() * 2 - 1) * 0.35;
    addStereoSample(left, right, start + i, tone * env * gain * 0.42, gL, gR);
  }
}

function synthType(left, right, t0, gain, pan) {
  const [gL, gR] = panGains(pan);
  const n = Math.floor(0.024 * SR);
  const start = Math.floor(t0 * SR);
  const rng = makeRng(Math.floor(t0 * 10000) + 91);
  const pitch = 1 + (rng() - 0.5) * 0.22;
  for (let i = 0; i < n; i++) {
    const dt = i / SR;
    const env = Math.exp(-dt * 240);
    const sig = (Math.sin(2 * Math.PI * 1750 * pitch * dt) * 0.6 + (rng() * 2 - 1) * 0.4) * env;
    addStereoSample(left, right, start + i, sig * gain * 0.28, gL, gR);
  }
}

function synthPop(left, right, t0, gain, pan) {
  const [gL, gR] = panGains(pan);
  const n = Math.floor(0.085 * SR);
  const start = Math.floor(t0 * SR);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const dt = i / SR;
    const env = Math.sin(Math.min(1, dt / 0.012) * Math.PI * 0.5) * Math.exp(-dt * 48);
    const freq = 280 + (1 - Math.exp(-dt * 55)) * 310;
    phase += (2 * Math.PI * freq) / SR;
    const sig = (Math.sin(phase) * 0.8 + Math.sin(phase * 2) * 0.15) * env;
    addStereoSample(left, right, start + i, sig * gain * 0.36, gL, gR);
  }
}

function synthChime(left, right, t0, gain, pan, cue) {
  const [gL, gR] = panGains(pan);
  const dur = Math.max(0.2, Number(cue?.dur || 0.48));
  const f0 = Number(cue?.freq || 523.25);
  const n = Math.floor(dur * SR);
  const start = Math.floor(t0 * SR);
  for (let i = 0; i < n; i++) {
    const dt = i / SR;
    const atk = Math.min(1, dt / 0.008);
    const env = atk * Math.exp(-dt * 7.5);
    const sig =
      (Math.sin(2 * Math.PI * f0 * dt) * 0.55 +
        Math.sin(2 * Math.PI * (f0 * 1.5) * dt) * 0.30 +
        Math.sin(2 * Math.PI * (f0 * 2.0) * dt) * 0.15) *
      env;
    addStereoSample(left, right, start + i, sig * gain * 0.34, gL, gR);
  }
}

function synthWhoosh(left, right, t0, gain, pan, cue) {
  const [gL, gR] = panGains(pan);
  const dur = Math.max(0.15, Number(cue?.dur || 0.34));
  const n = Math.floor(dur * SR);
  const start = Math.floor(t0 * SR);
  const rng = makeRng(Math.floor(t0 * 1000) + 53);
  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const env = Math.pow(Math.sin(Math.PI * u), 1.6);
    const alpha = 0.04 + 0.24 * Math.sin(Math.PI * u);
    const noise = rng() * 2 - 1;
    lp1 += alpha * (noise - lp1);
    lp2 += alpha * 0.65 * (lp1 - lp2);
    const hp = lp1 - lp2 * 0.7;
    addStereoSample(left, right, start + i, hp * env * gain * 0.55, gL, gR);
  }
}

function synthRiser(left, right, t0, gain, pan, cue) {
  const [gL, gR] = panGains(pan);
  const dur = Math.max(0.25, Number(cue?.dur || 0.75));
  const n = Math.floor(dur * SR);
  const start = Math.floor(t0 * SR);
  const rng = makeRng(Math.floor(t0 * 1000) + 79);
  let lp = 0;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const env = Math.pow(u, 1.8) * (u > 0.94 ? (1 - u) / 0.06 : 1);
    const freq = 140 + Math.pow(u, 2) * 740;
    phase += (2 * Math.PI * freq) / SR;
    const noise = rng() * 2 - 1;
    const alpha = 0.02 + 0.32 * u;
    lp += alpha * (noise - lp);
    const sig = (lp * 0.65 + Math.sin(phase) * 0.35) * env;
    addStereoSample(left, right, start + i, sig * gain * 0.42, gL, gR);
  }
}

function synthSub(left, right, t0, gain, pan) {
  const [gL, gR] = panGains(pan);
  const n = Math.floor(0.52 * SR);
  const start = Math.floor(t0 * SR);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const dt = i / SR;
    const atk = Math.min(1, dt / 0.015);
    const env = atk * Math.exp(-dt * 7.2);
    const freq = 92 * Math.exp(-dt * 9) + 38;
    phase += (2 * Math.PI * freq) / SR;
    const sig = Math.sin(phase) * env;
    addStereoSample(left, right, start + i, sig * gain * 0.45, gL, gR);
  }
}

function synthAmbientBed(left, right, duration, db, rootHz) {
  const amp = Math.pow(10, db / 20);
  const freqs = [rootHz, rootHz * 1.5, rootHz * 2.0, rootHz * 2.25];
  const fade = Math.min(1.5, duration * 0.2);
  for (let i = 0; i < left.length; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / Math.max(0.05, fade));
    const rel = Math.min(1, (duration - t) / Math.max(0.05, fade));
    const env = Math.max(0, Math.min(atk, rel));
    const breathe = 0.78 + 0.22 * Math.sin(2 * Math.PI * 0.14 * t);
    const val =
      Math.sin(2 * Math.PI * freqs[0] * t) * 0.45 +
      Math.sin(2 * Math.PI * freqs[1] * t + 0.7) * 0.28 +
      Math.sin(2 * Math.PI * freqs[2] * t + 1.3) * 0.16 +
      Math.sin(2 * Math.PI * freqs[3] * t + 2.1) * 0.11;
    const out = val * amp * env * breathe;
    left[i] += out;
    right[i] += out;
  }
}

function synthBpmPulse(left, right, duration, bpm, pulseDb) {
  if (!(bpm > 0)) return;
  const beatSec = 60 / bpm;
  const amp = Math.pow(10, pulseDb / 20);
  for (let b = 0; b * beatSec < duration; b++) {
    const t0 = b * beatSec;
    const start = Math.floor(t0 * SR);
    const n = Math.floor(0.09 * SR);
    const isDownbeat = b % 4 === 0;
    const f0 = isDownbeat ? 110 : 88;
    for (let i = 0; i < n; i++) {
      const dt = i / SR;
      const sig = Math.sin(2 * Math.PI * f0 * dt) * Math.exp(-dt * 42);
      addStereoSample(left, right, start + i, sig * amp * (isDownbeat ? 1.1 : 0.7), 1, 1);
    }
  }
}

function quantizeTime(tSec, bpm, mode) {
  if (!(bpm > 0) || !mode) return tSec;
  const divMap = { quarter: 1, '8th': 2, '16th': 4 };
  const subdiv = divMap[mode] || (mode === true ? 4 : Number(mode) || 4);
  const step = 60 / bpm / subdiv;
  return Math.round(tSec / step) * step;
}

function main() {
  const args = parseArgs(process.argv);
  const totalSamples = Math.max(1, Math.ceil(args.duration * SR));
  const left = new Float64Array(totalSamples);
  const right = new Float64Array(totalSamples);

  const cfg = { ambient: true, ambientDb: -28, rootHz: 110, bpm: 0, quantize: false, pulse: false, pulseDb: -31, cues: [] };
  if (args.cues) {
    if (!fs.existsSync(args.cues)) {
      console.error(`Cue file not found: ${path.resolve(args.cues)}`);
      process.exit(1);
    }
    const raw = fs.readFileSync(path.resolve(args.cues), 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) cfg.cues = parsed;
    else Object.assign(cfg, parsed);
  }

  const bpm = args.bpm > 0 ? args.bpm : Number(cfg.bpm || 0);
  if (cfg.ambient !== false) {
    synthAmbientBed(left, right, args.duration, Number(cfg.ambientDb ?? -28), Number(cfg.rootHz ?? 110));
  }
  if (cfg.pulse && bpm > 0) {
    synthBpmPulse(left, right, args.duration, bpm, Number(cfg.pulseDb ?? -31));
  }

  const dispatch = {
    click: synthClick,
    snap: synthSnap,
    type: synthType,
    pop: synthPop,
    chime: synthChime,
    whoosh: synthWhoosh,
    riser: synthRiser,
    sub: synthSub,
  };
  for (const cue of cfg.cues || []) {
    const fn = dispatch[String(cue.type || '').toLowerCase()];
    let t0 = cue.beat !== undefined && bpm > 0 ? Number(cue.beat) * (60 / bpm) : Number(cue.t ?? -1);
    const qMode = cue.quantize === false ? false : (cue.quantize || cfg.quantize);
    if (qMode) t0 = quantizeTime(t0, bpm, qMode);
    const gain = Number(cue.gain ?? 0.5);
    const pan = Number(cue.pan ?? 0);
    if (fn && t0 >= 0 && t0 < args.duration) fn(left, right, t0, gain, pan, cue);
  }

  const outPath = path.resolve(args.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const dataBytes = totalSamples * 4;
  const wav = Buffer.alloc(44 + dataBytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(SR, 24);
  wav.writeUInt32LE(SR * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < totalSamples; i++) {
    const ivL = Math.max(-32767, Math.min(32767, Math.round(Math.tanh(left[i]) * 32767)));
    const ivR = Math.max(-32767, Math.min(32767, Math.round(Math.tanh(right[i]) * 32767)));
    wav.writeInt16LE(ivL, 44 + i * 4);
    wav.writeInt16LE(ivR, 44 + i * 4 + 2);
  }

  fs.writeFileSync(outPath, wav);
  console.log(`OK: ${outPath} (${args.duration.toFixed(2)}s @ ${SR}Hz stereo${bpm > 0 ? `, bpm=${bpm}` : ''})`);
}

main();
