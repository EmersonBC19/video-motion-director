# Creative Director Briefing & Production Presets

This reference turns natural creative goals into concrete **agency-grade motion, camera, lighting, layout, and sound parameters**—eliminating the need for users to memorize or type `/` slash commands.

---

## 1. Director Briefing Protocol (5-Point Spec Lock)

Before inspecting deep code or writing `stage.html`, act like a senior creative director at a digital marketing & motion studio. If the user's prompt leaves critical creative decisions open, ask **concise, high-leverage questions** (prefer multiple-choice options with a recommended default first) to lock these 5 specs:

1. **Objective & Archetype**
   - *Conversion Ad (Meta / TikTok / LinkedIn)*: Scroll-stopping 3s hook, problem-to-solution proof, kinetic captions, CTA end-card.
   - *Product Launch / Showcase*: Tactile studio lighting, floating device frames, real `@2x` UI auto-zoom.
   - *Data Flow & Action Explainer (Figma + 3D / SVG style)*: Node-and-edge topology, traveling packets, state transitions, Z-layer depth.
   - *Interactive Walkthrough / Demo*: Real Playwright interactions with Screen-Studio cursor tracking.
2. **Platform & Aspect Ratio** (maps directly to `--aspect` / `--batch-aspects` in `render_studio.mjs`; use `--width` & `--height` only for custom sizes)
   - `16:9` Widescreen (`1920x1080` standard, `3840x2160` crisp 4K master) — Landing pages, YouTube, decks.
   - `9:16` Vertical (`1080x1920`) — Instagram Reels, TikTok, YouTube Shorts.
   - `4:5` Feed Portrait (`1080x1350`) or `1:1` Square (`1080x1080`) — Meta Ads & LinkedIn feeds.
3. **Visual Direction & Camera Preset**
   - Pick **1 Primary Archetype** + optional **Camera/Lighting Modifiers** from Section 2 below, always adapting palette & typography to the target project's real design tokens.
4. **Duration, Copy Language & Marketing Elements**
   - Typical runtimes: `15s` (high-velocity ad), `30s` (feature reel), `45–60s` (full showcase / architecture flow).
   - Confirm copy language, whether to include *sound-off* kinetic captions, and the final CTA / URL / badge.
5. **Source Proof & Deliverable**
   - Live app URL/dev server, CLI output/metrics, or conceptual architecture; confirm final output (`MP4 H.264`, `WebM`, and/or self-contained interactive HTML/SVG stage).

> [!TIP]
> Skip unnecessary questions when the user already specified the brief or explicitly asks for autonomous "auto/best judgment" defaults—simply state the locked 5-Point Spec concisely before building.

---

## 2. Built-In Visual & Cinematography Grammar

Never expose these internal preset IDs as required `/` commands to the user; map natural user intent (or brief selections) directly into these deterministic scene parameters (all theme keys map 1:1 to `StudioKit.applyPreset('<key>')` and aspect keys to `StudioKit.applyStageFormat('<aspect>')` / `render_studio.mjs --aspect <aspect>`):

### A. Marketing & Product Archetypes

| Preset Concept | Layout & Lighting Spec | Camera & Motion Physics | Audio & Pacing Profile |
| :--- | :--- | :--- | :--- |
| **Studio Showcase** *(studio / showcase)* | Deep obsidian `#0A0B10` or brand-derived dark surface, soft overhead radial key light, specular top bezel border `rgba(255,255,255,0.12)`, floating `.studio-frame` cards. | `perspective: 1450px`, gentle continuous drift (`1.00 -> 1.04`), `easeOutExpo` reveals, Screen-Studio `1.4x–1.75x` auto-zoom on real UI clicks. | `2.2s–4.0s` beats, warm `-28 dB` pad, crisp `pop` + `click` + subtle `sub` on hero lockup. |
| **Meta / Social Conversion Ad** *(metaads)* | High-contrast hook badge + bold display headline in `0.0s–2.5s`, kinetic word-highlighted captions for muted autoplay, metric/social-proof pill, unambiguous CTA lockup at end. | Fast decisive cuts (`1.4s–2.6s` beats), `spring()` scale pops (`0.92 -> 1.0`), laser wipes between Problem -> Solution -> Proof. | High-tempo cues, `whoosh` on every beat cut, `pop` on caption/metric hits, clean ending hit on CTA. |
| **Lifestyle Context** *(lifestyleshot)* | Real UI capture seated inside a warm contextual workspace surface (subtle gradient table/desk tint, ambient window-light gradient, multi-layered realistic shadow). | Smooth lateral pan + shallow `rotateY(±6deg)` presentation without harsh neon edges. | Soft warm ambient (`rootHz: 98`), gentle tactile clicks, low-aggression transitions. |
| **Editorial Brand** *(editorial)* | Warm paper `#F5F4F0` or deep ink `#0B0D12`, bold editorial typography (`-0.04em` tracking), razor-thin `1px` dividers, generous negative space (`>= 35%` canvas). | Minimal tilt, disciplined linear/cubic wipes, rhythmic typographic stagger (`40ms–70ms` per word). | Minimalist dry `click` and `sub`, sparse `whoosh`, optional silence/low `-32 dB` bed. |

### B. Camera, Angle & Lighting Modifiers

| Modifier Concept | Deterministic CSS / Stage Implementation |
| :--- | :--- |
| **Cinematic Low Angle** *(cinematic / low angle)* | Tilt camera rig slightly upward/heroic (`rotateX(8deg..13deg) rotateY(-12deg..-18deg)` with `perspective(1250px)`), optional `2.39:1` letterbox bars on `16:9`, deeper edge vignette (`0.65`), and slow push-in. |
| **Contraluz / Rim Glow** *(contraluz / luzneon)* | Place a focused radial backlight behind the hero frame/card (`filter: blur(48px)` at `0.22–0.35` opacity in the project's primary accent) plus a `1px` bright top/edge rim highlight so dark surfaces pop cleanly from the background. |
| **Drone / Isometric Overview** *(drone view)* | High-angle wide overview (`rotateX(46deg) rotateZ(-32deg)` or wide `scale(0.82)` pan) gliding diagonally across multiple UI screens or system topology clusters before diving (`scale -> 1.35`) into a focal node. |
| **Wide Lens Parallax** *(wide angle)* | Lower `perspective(920px)` with 3 depth planes (background grid `0.3x` parallax, midground device `1.0x`, foreground floating callout pills `1.35x`) to create genuine optical depth. |

### C. UI/UX, 3D Diagrams & SVG Data-Flow Archetypes (Figma + 3D Style)

| Diagram / Prototype Concept | Structural & Motion Specification |
| :--- | :--- |
| **Exploded View 3D** *(explodedview)* | Decompose a UI screen or architecture into 3–5 discrete layers separated along `Z` (`translateZ(0px)`, `translateZ(50px)`, `translateZ(100px)`, `translateZ(150px)`), angled at `rotateX(22deg) rotateY(-24deg)` with vertical dashed SVG guide lines and non-overlapping floating layer tags. |
| **SVG Data Flow & Actions** *(data flow / prototype)* | Render clean SVG nodes with ports, smooth cubic Bezier connectors (`stroke-dashoffset` draw-in), animated directional data packets traveling along `path.getPointAtLength(p * totalLen)`, and stateful node reactions (`idle -> processing -> verified` with ripple + status badge morph). |
| **Blueprint / Technical CAD** *(blueprint)* | Architectural grid overlay (`1px` subtle ticks), progressive vector wireframe outlines drawn via `stroke-dashoffset`, monospaced live dimensions/latency readouts, crosshair reticles tracking focal elements. |
| **3D Billboard Breakout** *(3dbillboard)* | Center a crisp framed bezel/window (`overflow: hidden` background stage) while foreground UI cards, badges, or vectors sit outside the clip layer with scaled cast drop-shadows over the frame edge—creating an optical "breaking out of the screen" depth effect. |

### D. Finish & Fidelity Profiles

- **Master 4K / Ultra-Crisp** *(4K / nitidez)*: Render at `--width 3840 --height 2160` (or `1080p` fed by `@2x` Playwright captures via `capture_screen.mjs --scale 2`). Avoid scaling up raster images > `1.0x` native pixels; keep all typography, icons, and diagrams pure vector DOM/SVG.
- **Color & Anti-Banding Grade** *(colorize / quitarruido)*: Derive 1 primary accent + 1 semantic state accent directly from the project's brand CSS/logo; enforce `>= 4.5:1` contrast for all body/caption text and maintain `0.025–0.032` SVG `feTurbulence` grain so dark gradients never band.

---

## 3. Marketing Storytelling Arcs & Timing Templates

### 15s High-Velocity Ad (`9:16` or `4:5`)
- `0.0s – 2.2s`: **Scroll-Stopper Hook** (bold problem/promise headline + rapid visual motion in frame 1–15).
- `2.2s – 6.5s`: **Product / Mechanism Reveal** (real UI auto-zoom or SVG data-flow action proving how it works).
- `6.5s – 11.5s`: **Proof / Differentiator Beat** (exploded 3D layers, latency/speed metric, or before/after wipe).
- `11.5s – 15.0s`: **Conversion CTA Lockup** (brand mark, clear value recap, action URL/button pulse).

### 30s Product Launch / Feature Reel (`16:9` or `9:16`)
- `0.0s – 3.5s`: **Hero Opening & Context**
- `3.5s – 10.5s`: **Core Interaction Walkthrough** (live Playwright capture + cursor arc + Screen-Studio zoom)
- `10.5s – 18.5s`: **Under-the-Hood Architecture / Data Flow** (SVG flow or Exploded UI 3D)
- `18.5s – 25.5s`: **Ecosystem / Metrics / Secondary Capability**
- `25.5s – 30.0s`: **Clean Brand Outro & CTA**

### 45–60s Deep Architecture / UI Prototype Demo (`16:9`)
- `0.0s – 5.0s`: **Editorial Title + System Thesis**
- `5.0s – 18.0s`: **Interactive Topology / State Machine Flow** (animated SVG connectors + packets + click actions)
- `18.0s – 38.0s`: **Multi-Step Live App Proof** (2–3 targeted auto-zoom sequences across real features)
- `38.0s – 52.0s`: **Exploded Layer / Performance Summary**
- `52.0s – 60.0s`: **End Card & Repository/Product Link**

---

## 4. Platform Safe Zones (Mandatory for Social & Ad Renders)

When rendering vertical or feed formats, keep all essential headlines, captions, UI buttons, and CTAs strictly inside the safe box so platform chrome (captions, like/share rails, top status bars) never covers them:

| Format | `--width` × `--height` | Safe Top | Safe Bottom | Safe Left | Safe Right |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Vertical (`9:16`)** Reels / TikTok / Shorts | `1080 × 1920` | `>= 180px` | `>= 360px` | `>= 72px` | `>= 150px` |
| **Feed Portrait (`4:5`)** Meta / IG | `1080 × 1350` | `>= 90px` | `>= 130px` | `>= 72px` | `>= 72px` |
| **Square (`1:1`)** Meta / LinkedIn | `1080 × 1080` | `>= 80px` | `>= 100px` | `>= 72px` | `>= 72px` |
| **Widescreen (`16:9`)** 1080p / 4K | `1920 × 1080` / `3840 × 2160` | `>= 72px` (`144px` @ 4K) | `>= 84px` (`168px` @ 4K) | `>= 96px` (`192px` @ 4K) | `>= 96px` (`192px` @ 4K) |
