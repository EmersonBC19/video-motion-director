---
name: video-motion-director
description: Creates natural, studio-grade 60fps MP4 motion-graphics videos, agency marketing ads, Figma-3D/SVG data-flow prototypes, and live Screen-Studio-style app walkthroughs with auto-zoom for ANY codebase or topic using a Chromium compositor, real Playwright screen captures, procedural SFX audio, and mandatory visual keyframe auditing. Use when asked to create a video, promo, ad, motion graphics, demo reel, SVG prototype, or animated walkthrough.
---

# Video Motion Director

Produce natural, agency-grade videos (`MP4` H.264 @ 60fps with SFX audio, or automatic `VP8 .webm` fallback) and animated/interactive HTML+SVG prototypes for **any repository, app, CLI, marketing brief, or creative concept**.

> [!IMPORTANT]
> Never reuse project-specific names or assets across repos. Always inspect the active workspace first so the script, palette, UI captures, metrics, and story belong 100% to the current target.
> Never ask the user to type `/` slash commands—all cinematography, lighting, marketing-ad, 3D diagram, and SVG data-flow grammar is built directly into `./references/creative-presets.md`.

## Architecture Overview

This skill avoids flat 2D pixel-snapping libraries and "glossy AI" visuals by driving **Playwright Chromium** as a deterministic 60fps HTML5/CSS/SVG/WebGL frame compositor, paired with real browser recordings, procedural Node.js WAV sound design, and FFmpeg encoding:

- `./references/creative-presets.md` — **Creative Director Briefing Protocol (5-Point Spec)**, embedded visual/camera/lighting/marketing presets, storytelling arcs, and social safe zones.
- `./references/studio-motion-guide.md` — Editorial & Figma-3D art direction, anti-AI checklist, beat pacing, and camera curves.
- `./scripts/studio_kit.js` — Reusable browser motion engine: multi-aspect presets (`16:9`, `9:16`, `4:5`, `1:1`, `4k`), theme/camera presets, `autoZoomToCursor`, `renderCursorOverlay`, `syncVideo` (deterministic frame-accurate `<video>` seeking), `mountExplodedDomLayers`, `createDeviceFrame` (`browser`/`phone`/`terminal`), `renderTerminalLines`, `animateCounter`, `drawDomConnectors`, `renderCTAEndCard`, `updateExplodedStack` (Z-layers), `updateBillboard3D`, `createFlowGraph` (SVG data-flow nodes, packets, state actions, standalone SVG export), `renderKineticCaptions`, `checkTextBounds`, and interactive scrubber UI.
- `./scripts/render_studio.mjs` — Deterministic frame-by-frame Chromium -> FFmpeg H.264 MP4 (or VP8 WebM) renderer supporting `--aspect`, `--batch-aspects`, `--lossless` (PNG frame pipe), `--bgm` + `--voiceover` (with FFmpeg auto-ducking), `--preset`, `--safe-zones`, `--width`, `--height`, `--fps`, `--duration`, `--audio`, `--motion-blur`, and `--previews`.
- `./scripts/export_prototype.mjs` — Bundles `stage.html` + `studio_kit.js` + local assets into a self-contained single-file interactive HTML prototype (`--out`) and/or extracts a `FlowGraph` into a standalone animated `.svg` (`--svg-out`).
- `./scripts/capture_screen.mjs` — Real Chromium UI interaction + `@2x` screenshot + DOM component layer extractor (`--layers`, emitting transparent component PNGs & `dom_layers.json`) + optional continuous video recording (`--record-video`) + cursor trajectory (`cursor_track.json`) so `StudioKit.autoZoomToCursor` and `updateExplodedStack` use real app geometry.
- `./scripts/synth_sfx.mjs` (or optional Python equivalent `./scripts/synth_sfx.py`) — Zero-dependency procedural stereo SFX, BPM pulse & ambient bed generator from a JSON cue sheet (`click`, `snap`, `pop`, `chime`, `whoosh`, `riser`, `sub`, `type`, plus `pan` and `bpm` quantization).
- `./scripts/studio_stage_template.html` — Responsive multi-aspect studio stage pre-wired with `./studio_kit.js`, `window.__setStudioTime(t, frame, totalFrames, fps)`, safe-zone CSS variables, 3D `perspective()` camera rig, SVG film-grain (`feTurbulence`), editorial vignette, and interactive browser playback bar.

---

## Step-by-Step Workflow

### 1. Creative Director Briefing (Lock the 5-Point Spec)
Read `./references/creative-presets.md` and `./references/studio-motion-guide.md` first.
Before designing frames, act as a senior creative director and verify the **5-Point Director Spec**:
1. **Objective & Archetype**: Marketing/conversion ad, product launch showcase, live UI walkthrough, SVG data-flow/action prototype, or 3D explainer.
2. **Platform & Aspect Ratio**: `16:9` (`1920x1080` or `3840x2160` 4K), `9:16` (`1080x1920` Reels/TikTok/Shorts), `4:5` (`1080x1350`), or `1:1` (`1080x1080`).
3. **Visual Preset & Modifiers**: Select from `./references/creative-presets.md` (e.g., *Studio Showcase*, *Meta Social Ad*, *Exploded View 3D*, *SVG Data Flow*, *Blueprint CAD*, *3D Billboard*, *Editorial*, *Cinematic Low Angle*, *Contraluz*) adapted to the project's brand palette.
4. **Duration, Language & Marketing Copy**: Runtime (`15s` / `30s` / `45–60s`), copy language, sound-off kinetic captions, initial hook (`0–2.5s`), and closing CTA.
5. **Source Proof & Deliverable**: Real app URL, CLI/tests, or conceptual diagram; MP4/WebM video and/or self-contained interactive HTML/SVG stage.

- **When key specs are missing**: Ask concise, focused questions (using multiple-choice options with a recommended first option when supported, or brief grouped questions) before building.
- **When the user already gave full specs or asks for "auto/default"**: State the locked 5-Point Spec clearly and proceed directly.

### 2. Discover the Target Project (Zero Assumptions)
Inspect only what you need to ground every visual claim in reality:
- Check stack & metadata (`README.md`, `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, CSS theme variables, logos/icons).
- Determine how best to prove **real functionality**:
  - **Web / UI / Extension / Desktop webview:** Start or load a real URL / HTML surface and script genuine clicks, hovers, scrolls, and typing via `./scripts/capture_screen.mjs`.
  - **Backend / API / CLI / Library:** Capture real command outputs, JSON payloads, benchmarks, animated SVG data-flow topologies (`nodes -> edges -> traveling packets -> state transitions`), and passing test counts.
  - **Conceptual / Marketing / UI-UX Prototype:** Build crisp editorial typography, exploded Z-axis UI layers (`translateZ`), animated SVG flows/actions, and tactile grain/lighting matching the chosen preset.

### 3. Capture Real Proof & Visual Assets
Keep all generated stage files in a clean temporary or `scratch/` directory (or user-requested path) — **never pollute tracked project source files** unless explicitly asked:
- Run real Playwright UI captures (`node "<skill_dir>/scripts/capture_screen.mjs" ...`) at `2x` scale (matching the aspect needed—e.g. `1280x760` for `16:9` frames or mobile viewport `430x932` for `9:16` vertical videos) so every button hover, dropdown, modal, and theme switch is genuinely rendered by Chromium.
- For **Exploded 3D UI** scenes, pass `--layers "#nav,#main-card,#modal"` (or `plan.layers`) to export transparent per-component PNGs + `dom_layers.json`, and pass `--record-video` when live scrolling/Canvas playback adds authenticity inside a 3D frame.
- Record cursor coordinates + action timestamps so your stage can smoothly zoom the 3D camera into exact click targets using `cursor_track.json` and `StudioKit.autoZoomToCursor`.
- Avoid AI-generated "neon 3D glowing spheres/crystals" artwork unless specifically requested; rely on authentic UI footage, editorial typography, Figma-style exploded 3D layers, clean vector SVG flow diagrams, and calibrated studio lighting.

### 4. Build the 60fps Studio Stage + Sound Cue Sheet
Copy `./scripts/studio_stage_template.html` (and optionally `./scripts/studio_kit.js` + `./scripts/fonts/` if opening the stage directly in a browser; `render_studio.mjs` and `export_prototype.mjs` resolve both automatically) to your working directory (e.g. `<workdir>/stage.html`), set `window.STAGE_CONFIG` (`aspect`, `preset`, `duration`, `fps`), and author beats matching the selected storytelling arc (`1.4s – 4.5s` each):
- Use `StudioKit` primitives inside `window.renderStudioFrame(t, frame, totalFrames, fps)` (make it `async` whenever awaiting `StudioKit.syncVideo(videoEl, t)`):
  - `StudioKit.autoZoomToCursor(track, t)` + `StudioKit.renderCursorOverlay(frameEl, camState)` + `StudioKit.syncVideo(videoEl, t)` for live Screen-Studio walkthroughs and embedded `recording.webm` playback.
  - `StudioKit.createDeviceFrame({ kind: 'browser' | 'phone' | 'terminal' })`, `StudioKit.renderTerminalLines`, `StudioKit.animateCounter`, and `StudioKit.renderCTAEndCard` for rapid agency showcase/ad assembly.
  - `StudioKit.createFlowGraph(svgEl, { nodes, edges, packets, actions })` and `StudioKit.drawDomConnectors(svgEl, pairs, progress)` for interactive SVG data flows and live DOM card connectors.
  - `StudioKit.mountExplodedDomLayers(containerEl, domLayersJson)` + `StudioKit.updateExplodedStack(containerEl, progress)` and `StudioKit.updateBillboard3D(frameEl, breakoutEls, progress)` for Figma-3D Z-layer depth.
  - `StudioKit.renderKineticCaptions(el, cues, t)` inside `.safe-frame` for sound-off social ads.
- Keep motion continuous across cuts (*match cuts*, gentle camera parallax drift, flowing SVG Bezier packets, stateful node transitions, cursor tracking, animated counters, horizontal laser wipes).
- Ensure **zero clipped text, safe-zone violations, or missing glyphs**: prefer the bundled OFL fonts (`Inter`, `JetBrains Mono` in `./scripts/fonts/`, already declared via `@font-face` in the template) so renders look identical on every machine; use `data-fit="shrink"` on flexible titles, and give containers generous padding.
- Author `cues.json` matching exact keyframe timestamps (optionally with `bpm`, `pulse: true`, and stereo `pan: -1..1`):
  - `whoosh` on scene cuts / laser wipes (`riser` leading into major drops)
  - `click` / `snap` when the virtual cursor presses a button or triggers a flow action
  - `pop` / `chime` on card entrances, verified state completions, or CTA reveals
  - `type` ticks during terminal typing
  - `sub` discrete low-end hit on hook/headline reveals + optional subtle warm ambient pad (`"ambient": true`).

### 5. Render Audio, Video & Interactive Prototypes with Preview Keyframes
1. Generate synchronized stereo audio WAV:
   ```powershell
   node "<skill_dir>/scripts/synth_sfx.mjs" --cues "<workdir>/cues.json" --duration 30 --out "<workdir>/audio.wav"
   ```
2. Render 60fps video using `--aspect` (`16:9`, `9:16`, `4:5`, `1:1`, `4k`) or `--batch-aspects "16:9,9:16,1:1"` for multi-platform delivery. Add `--lossless` for crisp PNG frame capture on final masters, `--bgm` / `--voiceover` for auto-ducked audio mixing, and `--safe-zones` on a quick preview pass when checking social chrome margins:
   ```powershell
   node "<skill_dir>/scripts/render_studio.mjs" `
     --stage "<workdir>/stage.html" `
     --out "<workdir>/promo.mp4" `
     --aspect 16:9 `
     --fps 60 `
     --duration 30 `
     --audio "<workdir>/audio.wav" `
     --previews "30,150,320,540,780,1080,1380,1680"
   ```
   *(If full `ffmpeg` is missing on another machine, `render_studio.mjs` automatically falls back to Playwright's `ffmpeg-win64.exe` exporting `.webm`.)*
   Treat every `PAGE WARNING` / `PAGE ERROR` / `PAGE EXCEPTION` line in the render output as a defect to fix (e.g. a `StudioKit.syncVideo` seek timeout means that frame may show a stale video image).
3. *(Optional when delivering an interactive UI/UX or data-flow prototype)* Export a self-contained single-file HTML prototype and/or standalone animated SVG:
   ```powershell
   node "<skill_dir>/scripts/export_prototype.mjs" `
     --stage "<workdir>/stage.html" `
     --out "<workdir>/prototype.html" `
     --svg-out "<workdir>/flow.svg" `
     --duration 30
   ```

### 6. Mandatory Visual QA Loop & Cleanup
1. Inspect **every single exported preview PNG** using your file/image reading tool.
2. Check strictly for:
   - Text collisions during splits/wipes or shrunk containers
   - Overflowing cards, cut-off subtitles, unreadable dark-on-dark contrast
   - Platform safe-zone violations on `9:16` / `4:5` / `1:1` renders
   - Cropped UI captures, broken SVG paths, or jittery frames
   - Flat/empty dead moments (especially the `0–2.5s` hook!)
3. Fix all visual issues in `stage.html` / `cues.json`, re-render **all** affected frames, inspect the updated previews, and only then delete temporary preview PNGs and `audio.wav` (unless the user wants intermediate build scripts or interactive HTML/SVG stages kept cleanly).

### 7. Delivery Checklist
In your final message to the user:
- Summarize the locked **Creative Spec** (archetype, visual preset applied, aspect ratio, duration).
- Link the exact rendered `.mp4` (or `.webm`) path and reusable script/stage path (plus any interactive HTML/SVG prototype if requested).
- State only verified specs observed from tool output: exact resolution, fps, duration, file size, codec/audio status, and summary of each scene verified.
