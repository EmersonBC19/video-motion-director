# Studio Motion & Anti-AI Direction Guide

To make programmatic videos and interactive prototypes look **crafted by a boutique digital marketing & animation studio** (Linear, Apple, Stripe, Framer, Screen Studio, Figma + 3D) rather than generated templates or AI slides (also see [creative-presets.md](./creative-presets.md) for full briefing specs and preset mappings):

## 1. Visual Hygiene (Kill the "AI / PowerPoint" Look)
- **Negative Space > Dense Cards**: Never cram 6 bullet-point cards onto a single canvas. Show **1 bold focal idea + 1 real visual/UI capture or active diagram** per 2–4 second beat.
- **No Generic Neon 3D Slop**: Avoid AI-generated floating spheres, glass prisms, or unreadable pseudo-UI textures. Showcase **real app recordings, live DOM states, real terminal telemetry, exploded 3D UI layers, and sharp editorial vector/SVG data-flow diagrams**.
- **Color Discipline**: Pick either deep studio charcoal (`#0A0B10`), warm editorial paper (`#F5F4F0`), or a surface directly derived from the project's actual brand palette, with 1 primary accent color and 1 secondary state color (success/warning).
- **Analog Texture**: Overlay 2–3% SVG fractal noise (`feTurbulence`) + subtle soft edge vignette so gradients never feel sterile or banded.
- **Aspect & Safe-Zone Discipline**: Adapt the layout mathematically to the chosen target (`16:9`, `9:16`, `4:5`, `1:1`, or `4K`) and respect the platform safe zones in `./creative-presets.md` so social overlays never cover hooks, captions, or CTAs.

## 2. Agency Marketing & UI/UX Prototype Craft
- **3-Second Scroll-Stopper Hook (Ads & Promos)**: Frame 15–150 (`0.25s–2.5s`) must already convey visual motion and the core promise—never waste the first 2 seconds on a blank fade-in.
- **Sound-Off Legibility**: For social/marketing formats, pair voiceover or visual beats with high-contrast kinetic captions and crisp callout pills (`>= 4.5:1` contrast, generous container padding).
- **Figma-3D & SVG Data-Flow Causality**: When visualizing architectures, workflows, or interactive UI prototypes:
  - Separate UI/system planes cleanly along `Z` (`translateZ`) with proportional elevation shadows and non-colliding dashed leader lines.
  - Drive SVG data packets along smooth Bezier paths (`getPointAtLength`) with cause-and-effect node state reactions (`idle -> active -> verified`) instead of random decorative dots.

## 3. Motion Physics & Camera Language
- **60 fps Subpixel Precision**: Render inside Chromium at the target resolution (`1920x1080`, `1080x1920`, `1080x1350`, or `3840x2160` @ 60fps; or `30fps` when fast iteration is prioritized) with fractional CSS transforms (`translate3d(..., 0) scale(...) rotateY(...)`). Avoid integer-only pixel coordinates on slow sweeps.
- **No Linear Stops**: Use decisive deceleration curves (`cubic-bezier(0.16, 1, 0.3, 1)` for UI slides, spring physics `exp(-damping*t)*cos(freq*t)` for micro pops, and `cubic-bezier(0.65, 0, 0.35, 1)` for camera zooms).
- **Keep Continuous Life**: Even while the viewer reads a headline for 1.5s, keep subtle motion alive — gentle `1.00 -> 1.03` camera drift, pulsing packet flow along an SVG curve, live scrolling terminal output, or cursor movement toward the next target.
- **Screen-Studio Auto-Zoom**: When spotlighting a feature inside a recorded UI frame (`capture_screen.mjs`), move the virtual cursor along an eased Bezier arc to the target control, fire a tactile click + subtle scale dip (`0.96 -> 1.0`) + audio `click`, and smoothly pan/zoom the `.camera-rig` (`1.4x–1.75x`) onto that focal zone before zooming back out.

## 4. Audio Sync Discipline
- Quiet, tasteful sound design does ~40% of the perceived studio quality:
  - Keep peak levels gentle (`ambient` background <= `-24 dB`, `click`/`type` crisp short transients <= `-10 dB`, `whoosh` filtered noise transitions <= `-14 dB`).
  - Place `click`, `pop`, and `whoosh` cue timestamps within `±1 frame (16 ms)` of the visual peak.
