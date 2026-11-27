"""
Zero-dependency procedural SFX, BPM pulse & stereo ambient synthesizer (Python stdlib wave/math).
Reads a cue JSON file and writes a 48kHz 16-bit stereo WAV file synced to video timestamps.
Supports constant-power stereo panning (pan: -1..1), BPM beat quantization, and cues:
  click, snap, type, pop, chime, whoosh, riser, sub

Usage:
  python synth_sfx.py --cues cues.json --duration 60 --out audio.wav [--bpm 120]
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import struct
import wave

SR = 48000


def pan_gains(pan: float = 0.0) -> tuple[float, float]:
    p = max(-1.0, min(1.0, float(pan)))
    theta = ((p + 1.0) * 0.5) * (math.pi / 2.0)
    return math.cos(theta) * math.sqrt(2.0), math.sin(theta) * math.sqrt(2.0)


def add_stereo_sample(left: list[float], right: list[float], idx: int, val: float, gl: float, gr: float) -> None:
    if 0 <= idx < len(left):
        left[idx] += val * gl
        right[idx] += val * gr


def synth_click(left: list[float], right: list[float], t0: float, gain: float, pan: float, _cue: dict) -> None:
    gl, gr = pan_gains(pan)
    n = int(0.045 * SR)
    start = int(t0 * SR)
    rng = random.Random(int(t0 * 1000) + 17)
    for i in range(n):
        dt = i / SR
        env = math.exp(-dt * 155.0)
        freq = 1450.0 * math.exp(-dt * 45.0) + 280.0
        tone = math.sin(2.0 * math.pi * freq * dt) * 0.72 + (rng.random() * 2.0 - 1.0) * 0.28 * math.exp(-dt * 260.0)
        add_stereo_sample(left, right, start + i, tone * env * gain * 0.48, gl, gr)


def synth_snap(left: list[float], right: list[float], t0: float, gain: float, pan: float, _cue: dict) -> None:
    gl, gr = pan_gains(pan)
    n = int(0.022 * SR)
    start = int(t0 * SR)
    rng = random.Random(int(t0 * 1000) + 31)
    for i in range(n):
        dt = i / SR
        env = math.exp(-dt * 280.0)
        freq = 2200.0 * math.exp(-dt * 110.0) + 420.0
        tone = math.sin(2.0 * math.pi * freq * dt) * 0.65 + (rng.random() * 2.0 - 1.0) * 0.35
        add_stereo_sample(left, right, start + i, tone * env * gain * 0.42, gl, gr)


def synth_type(left: list[float], right: list[float], t0: float, gain: float, pan: float, _cue: dict) -> None:
    gl, gr = pan_gains(pan)
    n = int(0.024 * SR)
    start = int(t0 * SR)
    rng = random.Random(int(t0 * 10000) + 91)
    pitch = 1.0 + (rng.random() - 0.5) * 0.22
    for i in range(n):
        dt = i / SR
        env = math.exp(-dt * 240.0)
        sig = (math.sin(2.0 * math.pi * 1750.0 * pitch * dt) * 0.6 + (rng.random() * 2.0 - 1.0) * 0.4) * env
        add_stereo_sample(left, right, start + i, sig * gain * 0.28, gl, gr)


def synth_pop(left: list[float], right: list[float], t0: float, gain: float, pan: float, _cue: dict) -> None:
    gl, gr = pan_gains(pan)
    n = int(0.085 * SR)
    start = int(t0 * SR)
    phase = 0.0
    for i in range(n):
        dt = i / SR
        env = math.sin(min(1.0, dt / 0.012) * math.pi * 0.5) * math.exp(-dt * 48.0)
        freq = 280.0 + (1.0 - math.exp(-dt * 55.0)) * 310.0
        phase += 2.0 * math.pi * freq / SR
        sig = (math.sin(phase) * 0.8 + math.sin(phase * 2.0) * 0.15) * env
        add_stereo_sample(left, right, start + i, sig * gain * 0.36, gl, gr)


def synth_chime(left: list[float], right: list[float], t0: float, gain: float, pan: float, cue: dict) -> None:
    gl, gr = pan_gains(pan)
    dur = max(0.2, float(cue.get("dur", 0.48)))
    f0 = float(cue.get("freq", 523.25))
    n = int(dur * SR)
    start = int(t0 * SR)
    for i in range(n):
        dt = i / SR
        atk = min(1.0, dt / 0.008)
        env = atk * math.exp(-dt * 7.5)
        sig = (
            math.sin(2.0 * math.pi * f0 * dt) * 0.55
            + math.sin(2.0 * math.pi * (f0 * 1.5) * dt) * 0.30
            + math.sin(2.0 * math.pi * (f0 * 2.0) * dt) * 0.15
        ) * env
        add_stereo_sample(left, right, start + i, sig * gain * 0.34, gl, gr)


def synth_whoosh(left: list[float], right: list[float], t0: float, gain: float, pan: float, cue: dict) -> None:
    gl, gr = pan_gains(pan)
    dur = max(0.15, float(cue.get("dur", 0.34)))
    n = int(dur * SR)
    start = int(t0 * SR)
    rng = random.Random(int(t0 * 1000) + 53)
    lp1 = 0.0
    lp2 = 0.0
    for i in range(n):
        u = i / n
        env = math.sin(math.pi * u) ** 1.6
        alpha = 0.04 + 0.24 * math.sin(math.pi * u)
        noise = rng.random() * 2.0 - 1.0
        lp1 += alpha * (noise - lp1)
        lp2 += (alpha * 0.65) * (lp1 - lp2)
        hp = lp1 - lp2 * 0.7
        add_stereo_sample(left, right, start + i, hp * env * gain * 0.55, gl, gr)


def synth_riser(left: list[float], right: list[float], t0: float, gain: float, pan: float, cue: dict) -> None:
    gl, gr = pan_gains(pan)
    dur = max(0.25, float(cue.get("dur", 0.75)))
    n = int(dur * SR)
    start = int(t0 * SR)
    rng = random.Random(int(t0 * 1000) + 79)
    lp = 0.0
    phase = 0.0
    for i in range(n):
        u = i / n
        env = (u ** 1.8) * ((1.0 - u) / 0.06 if u > 0.94 else 1.0)
        freq = 140.0 + (u ** 2.0) * 740.0
        phase += 2.0 * math.pi * freq / SR
        noise = rng.random() * 2.0 - 1.0
        alpha = 0.02 + 0.32 * u
        lp += alpha * (noise - lp)
        sig = (lp * 0.65 + math.sin(phase) * 0.35) * env
        add_stereo_sample(left, right, start + i, sig * gain * 0.42, gl, gr)


def synth_sub(left: list[float], right: list[float], t0: float, gain: float, pan: float, _cue: dict) -> None:
    gl, gr = pan_gains(pan)
    n = int(0.52 * SR)
    start = int(t0 * SR)
    phase = 0.0
    for i in range(n):
        dt = i / SR
        atk = min(1.0, dt / 0.015)
        env = atk * math.exp(-dt * 7.2)
        freq = 92.0 * math.exp(-dt * 9.0) + 38.0
        phase += 2.0 * math.pi * freq / SR
        sig = math.sin(phase) * env
        add_stereo_sample(left, right, start + i, sig * gain * 0.45, gl, gr)


def synth_ambient_bed(left: list[float], right: list[float], duration: float, db: float, root_hz: float) -> None:
    amp = 10.0 ** (db / 20.0)
    freqs = [root_hz, root_hz * 1.5, root_hz * 2.0, root_hz * 2.25]
    fade = min(1.5, duration * 0.2)
    for i in range(len(left)):
        t = i / SR
        atk = min(1.0, t / max(0.05, fade))
        rel = min(1.0, (duration - t) / max(0.05, fade))
        env = max(0.0, min(atk, rel))
        breathe = 0.78 + 0.22 * math.sin(2.0 * math.pi * 0.14 * t)
        val = (
            math.sin(2.0 * math.pi * freqs[0] * t) * 0.45
            + math.sin(2.0 * math.pi * freqs[1] * t + 0.7) * 0.28
            + math.sin(2.0 * math.pi * freqs[2] * t + 1.3) * 0.16
            + math.sin(2.0 * math.pi * freqs[3] * t + 2.1) * 0.11
        ) * amp * env * breathe
        left[i] += val
        right[i] += val


def synth_bpm_pulse(left: list[float], right: list[float], duration: float, bpm: float, pulse_db: float) -> None:
    if bpm <= 0.0:
        return
    beat_sec = 60.0 / bpm
    amp = 10.0 ** (pulse_db / 20.0)
    b = 0
    while b * beat_sec < duration:
        t0 = b * beat_sec
        start = int(t0 * SR)
        n = int(0.09 * SR)
        is_down = (b % 4) == 0
        f0 = 110.0 if is_down else 88.0
        mult = 1.1 if is_down else 0.7
        for i in range(n):
            dt = i / SR
            sig = math.sin(2.0 * math.pi * f0 * dt) * math.exp(-dt * 42.0)
            add_stereo_sample(left, right, start + i, sig * amp * mult, 1.0, 1.0)
        b += 1


def quantize_time(t_sec: float, bpm: float, mode) -> float:
    if bpm <= 0.0 or not mode:
        return t_sec
    div_map = {"quarter": 1, "8th": 2, "16th": 4}
    subdiv = div_map.get(mode, 4 if mode is True else int(mode))
    step = 60.0 / bpm / subdiv
    return round(t_sec / step) * step


def main() -> int:
    ap = argparse.ArgumentParser(description="Procedural stereo studio SFX synthesizer")
    ap.add_argument("--cues", help="Path to JSON cues manifest")
    ap.add_argument("--duration", type=float, required=True, help="Total audio duration in seconds")
    ap.add_argument("--out", required=True, help="Output WAV path")
    ap.add_argument("--bpm", type=float, default=0.0, help="Optional BPM grid override")
    args = ap.parse_args()

    total_samples = max(1, int(math.ceil(args.duration * SR)))
    left = [0.0] * total_samples
    right = [0.0] * total_samples

    cfg = {"ambient": True, "ambientDb": -28.0, "rootHz": 110.0, "bpm": 0.0, "quantize": False, "pulse": False, "pulseDb": -31.0, "cues": []}
    if args.cues:
        if not os.path.exists(args.cues):
            ap.error(f"cue file not found: {os.path.abspath(args.cues)}")
        with open(args.cues, "r", encoding="utf-8-sig") as f:
            loaded = json.load(f)
            if isinstance(loaded, dict):
                cfg.update(loaded)
            elif isinstance(loaded, list):
                cfg["cues"] = loaded

    bpm = args.bpm if args.bpm > 0.0 else float(cfg.get("bpm", 0.0))
    if cfg.get("ambient", True):
        synth_ambient_bed(left, right, args.duration, float(cfg.get("ambientDb", -28.0)), float(cfg.get("rootHz", 110.0)))
    if cfg.get("pulse", False) and bpm > 0.0:
        synth_bpm_pulse(left, right, args.duration, bpm, float(cfg.get("pulseDb", -31.0)))

    dispatch = {
        "click": synth_click,
        "snap": synth_snap,
        "type": synth_type,
        "pop": synth_pop,
        "chime": synth_chime,
        "whoosh": synth_whoosh,
        "riser": synth_riser,
        "sub": synth_sub,
    }
    for cue in cfg.get("cues", []):
        ctype = str(cue.get("type", "")).lower()
        t0 = float(cue["beat"]) * (60.0 / bpm) if ("beat" in cue and bpm > 0.0) else float(cue.get("t", -1.0))
        q_mode = False if cue.get("quantize") is False else (cue.get("quantize") or cfg.get("quantize"))
        if q_mode:
            t0 = quantize_time(t0, bpm, q_mode)
        gain = float(cue.get("gain", 0.5))
        pan = float(cue.get("pan", 0.0))
        fn = dispatch.get(ctype)
        if fn and 0.0 <= t0 < args.duration:
            fn(left, right, t0, gain, pan, cue)

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with wave.open(args.out, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray(total_samples * 4)
        for i in range(total_samples):
            iv_l = int(max(-32767, min(32767, math.tanh(left[i]) * 32767.0)))
            iv_r = int(max(-32767, min(32767, math.tanh(right[i]) * 32767.0)))
            struct.pack_into("<hh", frames, i * 4, iv_l, iv_r)
        wf.writeframes(bytes(frames))

    print(f"OK: {args.out} ({args.duration:.2f}s @ {SR}Hz stereo{f', bpm={bpm:g}' if bpm > 0 else ''})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
