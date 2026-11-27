/**
 * Video Motion Director — Studio Kit (Phase 2)
 * Browser-native, zero-dependency 60fps motion, Figma-3D Z-layer, SVG data-flow,
 * Screen-Studio auto-zoom, kinetic caption, and interactive prototype engine.
 * Works both via <script src="./studio_kit.js"> (including file:// offline) and CommonJS.
 */
(function (globalScope) {
  'use strict';

  const ASPECT_PRESETS = {
    '16:9': { label: 'Widescreen 1080p', width: 1920, height: 1080, safe: { top: 72, right: 96, bottom: 84, left: 96 } },
    '4k': { label: 'Widescreen 4K', width: 3840, height: 2160, safe: { top: 144, right: 192, bottom: 168, left: 192 } },
    '9:16': { label: 'Vertical Reels / Shorts', width: 1080, height: 1920, safe: { top: 180, right: 150, bottom: 360, left: 72 } },
    '4:5': { label: 'Feed Portrait', width: 1080, height: 1350, safe: { top: 90, right: 72, bottom: 130, left: 72 } },
    '1:1': { label: 'Square Social', width: 1080, height: 1080, safe: { top: 80, right: 72, bottom: 100, left: 72 } },
  };

  const THEME_PRESETS = {
    'studio-showcase': {
      bg: '#0A0B10',
      surface: 'rgba(18, 21, 32, 0.90)',
      border: 'rgba(255, 255, 255, 0.11)',
      accent: '#38BDF8',
      accent2: '#8B5CF6',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(980px 580px at 18% 12%, rgba(56,189,248,0.12), transparent 65%), radial-gradient(920px 620px at 84% 88%, rgba(139,92,246,0.10), transparent 65%), linear-gradient(180deg, #090A0F 0%, #0D101B 100%)',
      perspective: 1450,
      vignetteOpacity: 0.55,
      grainOpacity: 0.032,
      cameraBase: { rotX: 0, rotY: 0, rotZ: 0 },
    },
    'meta-social-ad': {
      bg: '#08090F',
      surface: 'rgba(17, 20, 34, 0.94)',
      border: 'rgba(255, 255, 255, 0.15)',
      accent: '#38BDF8',
      accent2: '#22D3EE',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#FFFFFF',
      muted: '#CBD5E1',
      stageBg: 'radial-gradient(760px 760px at 50% 18%, rgba(56,189,248,0.16), transparent 60%), linear-gradient(180deg, #07080D 0%, #101424 100%)',
      perspective: 1300,
      vignetteOpacity: 0.45,
      grainOpacity: 0.024,
      cameraBase: { rotX: 0, rotY: 0, rotZ: 0 },
    },
    'editorial-brand': {
      bg: '#F5F4F0',
      surface: 'rgba(255, 255, 255, 0.92)',
      border: 'rgba(15, 23, 42, 0.12)',
      accent: '#0F172A',
      accent2: '#2563EB',
      ok: '#059669',
      warn: '#D97706',
      text: '#0F172A',
      muted: '#475569',
      stageBg: 'radial-gradient(920px 640px at 20% 15%, rgba(37,99,235,0.06), transparent 62%), linear-gradient(180deg, #F7F6F2 0%, #EFECE5 100%)',
      perspective: 1650,
      vignetteOpacity: 0.14,
      grainOpacity: 0.028,
      cameraBase: { rotX: 0, rotY: 0, rotZ: 0 },
    },
    'lifestyle-context': {
      bg: '#131110',
      surface: 'rgba(28, 25, 23, 0.90)',
      border: 'rgba(255, 244, 230, 0.12)',
      accent: '#F59E0B',
      accent2: '#38BDF8',
      ok: '#10B981',
      warn: '#F97316',
      text: '#FAF8F5',
      muted: '#A8A29E',
      stageBg: 'radial-gradient(1000px 640px at 22% 10%, rgba(245,158,11,0.12), transparent 64%), radial-gradient(800px 600px at 80% 90%, rgba(56,189,248,0.08), transparent 64%), linear-gradient(180deg, #12100E 0%, #1C1917 100%)',
      perspective: 1400,
      vignetteOpacity: 0.42,
      grainOpacity: 0.028,
      cameraBase: { rotX: 2, rotY: -4, rotZ: 0 },
    },
    'exploded-ui-3d': {
      bg: '#090B12',
      surface: 'rgba(16, 21, 35, 0.88)',
      border: 'rgba(148, 163, 184, 0.22)',
      accent: '#38BDF8',
      accent2: '#A78BFA',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(960px 620px at 50% 42%, rgba(56,189,248,0.10), transparent 68%), linear-gradient(180deg, #07090F 0%, #0E1322 100%)',
      perspective: 1550,
      vignetteOpacity: 0.50,
      grainOpacity: 0.026,
      cameraBase: { rotX: 16, rotY: -20, rotZ: 0 },
    },
    'svg-data-flow': {
      bg: '#070A11',
      surface: 'rgba(14, 19, 32, 0.94)',
      border: 'rgba(56, 189, 248, 0.20)',
      accent: '#38BDF8',
      accent2: '#10B981',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(960px 580px at 50% 48%, rgba(16,185,129,0.08), transparent 66%), linear-gradient(180deg, #06090F 0%, #0B101D 100%)',
      perspective: 1500,
      vignetteOpacity: 0.48,
      grainOpacity: 0.025,
      cameraBase: { rotX: 0, rotY: 0, rotZ: 0 },
    },
    'blueprint-cad': {
      bg: '#071426',
      surface: 'rgba(10, 28, 52, 0.90)',
      border: 'rgba(56, 189, 248, 0.32)',
      accent: '#38BDF8',
      accent2: '#7DD3FC',
      ok: '#34D399',
      warn: '#FBBF24',
      text: '#E0F2FE',
      muted: '#7DD3FC',
      stageBg: 'repeating-linear-gradient(0deg, rgba(56,189,248,0.06) 0 1px, transparent 1px 40px), repeating-linear-gradient(90deg, rgba(56,189,248,0.06) 0 1px, transparent 1px 40px), linear-gradient(180deg, #061120 0%, #0A1B33 100%)',
      perspective: 1600,
      vignetteOpacity: 0.42,
      grainOpacity: 0.02,
      cameraBase: { rotX: 0, rotY: 0, rotZ: 0 },
    },
    '3d-billboard': {
      bg: '#06070B',
      surface: 'rgba(17, 21, 34, 0.94)',
      border: 'rgba(255, 255, 255, 0.16)',
      accent: '#38BDF8',
      accent2: '#8B5CF6',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(880px 520px at 52% 45%, rgba(139,92,246,0.16), transparent 62%), linear-gradient(180deg, #05060A 0%, #0B0E18 100%)',
      perspective: 1150,
      vignetteOpacity: 0.58,
      grainOpacity: 0.03,
      cameraBase: { rotX: 6, rotY: -12, rotZ: 0 },
    },
    'cinematic-low-angle': {
      bg: '#05060A',
      surface: 'rgba(14, 17, 26, 0.92)',
      border: 'rgba(255, 255, 255, 0.14)',
      accent: '#38BDF8',
      accent2: '#8B5CF6',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(760px 440px at 50% 60%, rgba(56,189,248,0.18), transparent 62%), linear-gradient(180deg, #040508 0%, #0A0D16 100%)',
      perspective: 1200,
      vignetteOpacity: 0.66,
      grainOpacity: 0.032,
      cameraBase: { rotX: 11, rotY: -14, rotZ: 0 },
    },
    'contraluz-neon': {
      bg: '#040509',
      surface: 'rgba(12, 15, 24, 0.94)',
      border: 'rgba(56, 189, 248, 0.28)',
      accent: '#22D3EE',
      accent2: '#A855F7',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(640px 420px at 50% 50%, rgba(34,211,238,0.22), transparent 64%), radial-gradient(520px 360px at 65% 40%, rgba(168,85,247,0.16), transparent 68%), #040509',
      perspective: 1350,
      vignetteOpacity: 0.68,
      grainOpacity: 0.028,
      cameraBase: { rotX: 4, rotY: -6, rotZ: 0 },
    },
    'drone-overview': {
      bg: '#080B12',
      surface: 'rgba(16, 21, 34, 0.90)',
      border: 'rgba(255, 255, 255, 0.12)',
      accent: '#38BDF8',
      accent2: '#8B5CF6',
      ok: '#10B981',
      warn: '#F59E0B',
      text: '#F8FAFC',
      muted: '#94A3B8',
      stageBg: 'radial-gradient(1100px 700px at 50% 45%, rgba(56,189,248,0.10), transparent 70%), linear-gradient(180deg, #07090F 0%, #0D1220 100%)',
      perspective: 1800,
      vignetteOpacity: 0.45,
      grainOpacity: 0.025,
      cameraBase: { rotX: 42, rotY: 0, rotZ: -26 },
    },
  };

  /* -------------------- Math & Easing Curves -------------------- */

  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, t0, t1) => (t1 <= t0 ? (t >= t0 ? 1 : 0) : clamp((t - t0) / (t1 - t0)));

  const easeOutExpo = (x) => {
    const c = clamp(x);
    return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
  };

  const easeInOutCubic = (x) => {
    const c = clamp(x);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  };

  const easeOutBack = (x, overshoot = 1.70158) => {
    const c = clamp(x);
    const m = c - 1;
    return 1 + (overshoot + 1) * Math.pow(m, 3) + overshoot * Math.pow(m, 2);
  };

  const spring = (x, stiffness = 7.5, freq = 10.0) => {
    const c = clamp(x);
    if (c <= 0 || c >= 1) return c;
    return 1 - Math.exp(-stiffness * c) * Math.cos(freq * c);
  };

  function cubicBezierPoint(p0, p1, p2, p3, u) {
    const t = clamp(u);
    const mt = 1 - t;
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
    };
  }

  /* -------------------- Format & Preset Setup -------------------- */

  function resolveAspectSpec(aspectOrDims) {
    if (!aspectOrDims) return ASPECT_PRESETS['16:9'];
    if (typeof aspectOrDims === 'string') {
      const key = aspectOrDims.toLowerCase();
      return ASPECT_PRESETS[key] || ASPECT_PRESETS['16:9'];
    }
    const w = Number(aspectOrDims.width || 1920);
    const h = Number(aspectOrDims.height || 1080);
    const matched = Object.values(ASPECT_PRESETS).find((p) => p.width === w && p.height === h);
    if (matched) return matched;
    const isTall = h > w;
    return {
      label: `${w}x${h}`,
      width: w,
      height: h,
      safe: isTall
        ? { top: Math.round(h * 0.095), right: Math.round(w * 0.13), bottom: Math.round(h * 0.18), left: Math.round(w * 0.065) }
        : { top: Math.round(h * 0.065), right: Math.round(w * 0.05), bottom: Math.round(h * 0.075), left: Math.round(w * 0.05) },
    };
  }

  function applyStageFormat(aspectOrDims, options = {}) {
    const spec = resolveAspectSpec(aspectOrDims);
    const root = document.documentElement;
    const uiScale = Number((Math.min(spec.width, spec.height) / 1080).toFixed(4));

    root.style.setProperty('--stage-w', `${spec.width}px`);
    root.style.setProperty('--stage-h', `${spec.height}px`);
    root.style.setProperty('--safe-top', `${spec.safe.top}px`);
    root.style.setProperty('--safe-right', `${spec.safe.right}px`);
    root.style.setProperty('--safe-bottom', `${spec.safe.bottom}px`);
    root.style.setProperty('--safe-left', `${spec.safe.left}px`);
    root.style.setProperty('--ui-scale', String(uiScale));

    const stage = options.stageEl || document.getElementById('stage');
    for (const el of [document.documentElement, document.body, stage]) {
      if (!el) continue;
      el.style.width = `${spec.width}px`;
      el.style.height = `${spec.height}px`;
    }
    if (stage) {
      stage.dataset.aspect = spec.width > spec.height ? 'landscape' : spec.height > spec.width ? 'portrait' : 'square';
    }

    const grainSvg = document.querySelector('.film-grain');
    if (grainSvg) {
      grainSvg.setAttribute('width', String(spec.width));
      grainSvg.setAttribute('height', String(spec.height));
    }

    if (options.showSafeZones !== undefined) {
      toggleSafeZoneOverlay(Boolean(options.showSafeZones), spec, stage);
    }
    return spec;
  }

  function toggleSafeZoneOverlay(visible, specOverride, stageEl) {
    const stage = stageEl || document.getElementById('stage');
    if (!stage) return;
    let overlay = stage.querySelector('.safe-zone-overlay');
    if (!visible) {
      if (overlay) overlay.style.display = 'none';
      return;
    }
    const spec = specOverride || resolveAspectSpec({ width: stage.clientWidth || 1920, height: stage.clientHeight || 1080 });
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'safe-zone-overlay';
      overlay.innerHTML = '<div class="safe-zone-box"><span>SAFE ZONE</span></div>';
      stage.appendChild(overlay);
    }
    overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:96;display:block;';
    const box = overlay.firstElementChild;
    box.style.cssText = `
      position:absolute;
      top:${spec.safe.top}px; right:${spec.safe.right}px; bottom:${spec.safe.bottom}px; left:${spec.safe.left}px;
      border:2px dashed rgba(56,189,248,0.75);
      background:rgba(56,189,248,0.04);
      border-radius:12px;
    `;
    const label = box.firstElementChild;
    label.style.cssText = 'position:absolute;top:8px;left:12px;font:600 12px/1 monospace;letter-spacing:0.1em;color:#38BDF8;background:rgba(10,11,16,0.8);padding:4px 8px;border-radius:4px;';
  }

  function applyPreset(name, overrides = {}) {
    const base = THEME_PRESETS[name] || THEME_PRESETS['studio-showcase'];
    const merged = { ...base, ...overrides };
    const root = document.documentElement;
    const varMap = {
      '--bg': merged.bg,
      '--surface': merged.surface,
      '--border': merged.border,
      '--accent': merged.accent,
      '--accent-2': merged.accent2,
      '--ok': merged.ok,
      '--warn': merged.warn,
      '--text': merged.text,
      '--muted': merged.muted,
    };
    for (const [k, v] of Object.entries(varMap)) {
      if (v) root.style.setProperty(k, v);
    }
    const stage = document.getElementById('stage');
    if (stage) {
      if (merged.stageBg) stage.style.background = merged.stageBg;
      if (merged.perspective) stage.style.perspective = `${merged.perspective}px`;
      stage.dataset.preset = name;
    }
    const grain = document.querySelector('.film-grain');
    if (grain && merged.grainOpacity !== undefined) grain.style.opacity = String(merged.grainOpacity);
    const vignette = document.querySelector('.vignette');
    if (vignette && merged.vignetteOpacity !== undefined) {
      vignette.style.background = `radial-gradient(circle at 50% 50%, transparent 56%, rgba(4, 6, 12, ${merged.vignetteOpacity}) 100%)`;
    }
    return merged;
  }

  /* -------------------- Camera Rig & Screen-Studio Auto-Zoom -------------------- */

  function sampleCamera(keys, t) {
    if (!keys || !keys.length) return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0 };
    if (t <= keys[0].t) return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, ...keys[0] };
    if (t >= keys[keys.length - 1].t) return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, ...keys[keys.length - 1] };
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b = keys[i + 1];
      if (t >= a.t && t <= b.t) {
        const p = easeInOutCubic((t - a.t) / Math.max(0.0001, b.t - a.t));
        return {
          x: lerp(a.x || 0, b.x || 0, p),
          y: lerp(a.y || 0, b.y || 0, p),
          zoom: lerp(a.zoom ?? 1, b.zoom ?? 1, p),
          rotX: lerp(a.rotX || 0, b.rotX || 0, p),
          rotY: lerp(a.rotY || 0, b.rotY || 0, p),
          rotZ: lerp(a.rotZ || 0, b.rotZ || 0, p),
        };
      }
    }
    return keys[keys.length - 1];
  }

  function applyCamera(cam, rigEl) {
    const rig = rigEl || document.getElementById('cameraRig');
    if (!rig) return;
    const x = cam.x || 0;
    const y = cam.y || 0;
    const z = cam.zoom ?? 1;
    const rx = cam.rotX || 0;
    const ry = cam.rotY || 0;
    const rz = cam.rotZ || 0;
    rig.style.transform = `translate3d(${x.toFixed(3)}px, ${y.toFixed(3)}px, 0) scale(${z.toFixed(4)}) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg)`;
  }

  /**
   * Computes smooth Screen-Studio auto-zoom camera + curved Bezier cursor state
   * directly from cursor_track.json emitted by capture_screen.mjs.
   */
  function autoZoomToCursor(track, t, opts = {}) {
    const events = (track?.events || []).filter((e) => typeof e.xNorm === 'number' && typeof e.yNorm === 'number');
    const stageW = opts.stageW || 1920;
    const stageH = opts.stageH || 1080;
    const maxZoom = opts.zoom ?? 1.55;
    const holdWindow = opts.holdWindow ?? 1.65;
    const zoomInDur = opts.zoomInDur ?? 0.55;
    const zoomOutDur = opts.zoomOutDur ?? 0.65;
    const arcLift = opts.arcLift ?? 0.045;

    if (!events.length) {
      return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, cursorX: 0.5, cursorY: 0.5, clickPulse: 0, activeEvent: null };
    }

    // 1. Curved cursor trajectory across events
    let cx = events[0].xNorm;
    let cy = events[0].yNorm;
    let activeEvent = events[0];
    for (let i = 0; i < events.length - 1; i++) {
      const a = events[i];
      const b = events[i + 1];
      if (t >= a.t && t <= b.t) {
        const travelSpan = Math.min(0.65, Math.max(0.18, (b.t - a.t) * 0.72));
        const moveStart = Math.max(a.t, b.t - travelSpan);
        const p = easeInOutCubic(seg(t, moveStart, b.t));
        const dx = b.xNorm - a.xNorm;
        const dy = b.yNorm - a.yNorm;
        const p0 = { x: a.xNorm, y: a.yNorm };
        const p3 = { x: b.xNorm, y: b.yNorm };
        const p1 = { x: a.xNorm + dx * 0.35 - dy * arcLift, y: a.yNorm + dy * 0.25 + dx * arcLift };
        const p2 = { x: a.xNorm + dx * 0.72 + dy * arcLift, y: a.yNorm + dy * 0.80 - dx * arcLift };
        const pt = cubicBezierPoint(p0, p1, p2, p3, p);
        cx = pt.x;
        cy = pt.y;
        activeEvent = p > 0.7 ? b : a;
        break;
      }
    }
    if (t >= events[events.length - 1].t) {
      activeEvent = events[events.length - 1];
      cx = activeEvent.xNorm;
      cy = activeEvent.yNorm;
    }

    // 2. Click pulse & zoom envelope around click/hover hotspots
    const hotspots = events.filter((e) => e.action === 'click' || e.action === 'hover');
    let zoomFactor = 0;
    let focusX = cx;
    let focusY = cy;
    let clickPulse = 0;

    for (const h of hotspots) {
      if (h.action === 'click' && t >= h.t && t <= h.t + 0.52) {
        clickPulse = Math.max(clickPulse, seg(t, h.t, h.t + 0.52));
      }
      const start = h.t - zoomInDur * 0.45;
      const peak = h.t + 0.1;
      const release = h.t + holdWindow;
      const end = release + zoomOutDur;
      if (t >= start && t <= end) {
        const env = t < peak
          ? easeInOutCubic(seg(t, start, peak))
          : t <= release
            ? 1
            : 1 - easeInOutCubic(seg(t, release, end));
        if (env > zoomFactor) {
          zoomFactor = env;
          focusX = h.xNorm;
          focusY = h.yNorm;
        }
      }
    }

    const zoom = lerp(1, maxZoom, zoomFactor);
    const maxOffsetX = (stageW * (zoom - 1)) / (2 * zoom);
    const maxOffsetY = (stageH * (zoom - 1)) / (2 * zoom);
    const rawX = (0.5 - focusX) * stageW * (zoom - 1) * 0.85;
    const rawY = (0.5 - focusY) * stageH * (zoom - 1) * 0.85;
    const x = clamp(rawX, -maxOffsetX * 1.1, maxOffsetX * 1.1);
    const y = clamp(rawY, -maxOffsetY * 1.1, maxOffsetY * 1.1);
    const rotY = (0.5 - focusX) * 5.5 * zoomFactor;
    const rotX = (focusY - 0.5) * 4.5 * zoomFactor;

    return { x, y, zoom, rotX, rotY, cursorX: cx, cursorY: cy, clickPulse, activeEvent };
  }

  function renderCursorOverlay(containerEl, state, opts = {}) {
    if (!containerEl || !state) return;
    const w = containerEl.clientWidth || parseFloat(containerEl.style.width) || 1280;
    const h = containerEl.clientHeight || parseFloat(containerEl.style.height) || 760;
    const px = state.cursorX * w;
    const py = state.cursorY * h;
    const zOffset = opts.zOffset ?? 220;

    let cursor = containerEl.querySelector('.studio-auto-cursor');
    if (!cursor) {
      cursor = document.createElement('div');
      cursor.className = 'cursor studio-auto-cursor';
      cursor.innerHTML = `
        <svg viewBox="0 0 30 36" width="30" height="36" fill="none">
          <path d="M3 2L26 17L15.5 20L19.5 31L14.5 33L10.5 22L3 28V2Z"
                fill="#FFFFFF" stroke="#0A0B10" stroke-width="2.2" stroke-linejoin="round"/>
        </svg>`;
      containerEl.appendChild(cursor);
    }

    const dip = state.clickPulse > 0 && state.clickPulse < 0.35
      ? 1 - 0.16 * Math.sin((state.clickPulse / 0.35) * Math.PI)
      : 1;
    cursor.style.left = '0px';
    cursor.style.top = '0px';
    cursor.style.zIndex = '999';
    cursor.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, ${zOffset}px) scale(${dip.toFixed(3)})`;

    let ripple = containerEl.querySelector('.studio-auto-ripple');
    if (state.clickPulse > 0 && state.clickPulse < 1) {
      if (!ripple) {
        ripple = document.createElement('div');
        ripple.className = 'ripple studio-auto-ripple';
        containerEl.appendChild(ripple);
      }
      const radius = lerp(8, 52, easeOutExpo(state.clickPulse));
      ripple.style.display = 'block';
      ripple.style.zIndex = '998';
      ripple.style.width = `${radius * 2}px`;
      ripple.style.height = `${radius * 2}px`;
      ripple.style.left = `${(px - radius).toFixed(2)}px`;
      ripple.style.top = `${(py - radius).toFixed(2)}px`;
      ripple.style.transform = `translate3d(0, 0, ${Math.max(0, zOffset - 6)}px)`;
      ripple.style.opacity = String((1 - state.clickPulse) * 0.85);
    } else if (ripple) {
      ripple.style.display = 'none';
    }
  }

  /* -------------------- Figma-3D Z-Layers & Billboard -------------------- */

  function updateExplodedStack(containerEl, progress, opts = {}) {
    if (!containerEl) return;
    const p = clamp(progress);
    const rx = lerp(0, opts.rotX ?? 24, p);
    const ry = lerp(0, opts.rotY ?? -26, p);
    const rz = lerp(0, opts.rotZ ?? 0, p);
    const scale = lerp(1, opts.scale ?? 0.92, p);

    containerEl.style.transformStyle = 'preserve-3d';
    containerEl.style.transform = `scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;

    const layers = containerEl.querySelectorAll('[data-z]');
    layers.forEach((el, idx) => {
      const zTarget = Number(el.dataset.z ?? idx * 55);
      const zNow = lerp(0, zTarget, p);
      const xOff = lerp(0, Number(el.dataset.dx || 0), p);
      const yOff = lerp(0, Number(el.dataset.dy || 0), p);
      el.style.transform = `translate3d(${xOff.toFixed(2)}px, ${yOff.toFixed(2)}px, ${zNow.toFixed(2)}px)`;
      const shadowSpread = 12 + Math.abs(zNow) * 0.45;
      const shadowY = 10 + Math.abs(zNow) * 0.35;
      el.style.boxShadow = `0 ${shadowY.toFixed(0)}px ${shadowSpread.toFixed(0)}px rgba(0, 0, 0, ${(0.22 + 0.35 * p).toFixed(2)})`;
    });
  }

  function updateBillboard3D(frameEl, breakoutEls, progress, opts = {}) {
    const p = easeOutExpo(progress);
    if (frameEl) {
      const rx = lerp(0, opts.rotX ?? 6, p);
      const ry = lerp(0, opts.rotY ?? -11, p);
      frameEl.style.transformStyle = 'preserve-3d';
      frameEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
    const items = Array.isArray(breakoutEls) ? breakoutEls : document.querySelectorAll(breakoutEls || '[data-breakout]');
    items.forEach((el) => {
      const z = Number(el.dataset.breakoutZ || 90);
      const tx = Number(el.dataset.breakoutX || 0);
      const ty = Number(el.dataset.breakoutY || -18);
      const s = spring(p);
      el.style.transform = `translate3d(${(tx * s).toFixed(2)}px, ${(ty * s).toFixed(2)}px, ${(z * s).toFixed(2)}px) scale(${lerp(0.88, 1, s).toFixed(4)})`;
      el.style.opacity = String(clamp(p * 1.4));
    });
  }

  /* -------------------- SVG FlowGraph Engine (Data Flow & Actions) -------------------- */

  const registeredFlowGraphs = [];

  function escapeHtml(s) {
    return String(s ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&#39;', '"': '&quot;' }[c]));
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    }
    return el;
  }

  function computeEdgePath(a, b, curve = 'cubic') {
    const aw = a.w || 210;
    const ah = a.h || 88;
    const bw = b.w || 210;
    const bh = b.h || 88;
    const ax = a.x + aw / 2;
    const ay = a.y;
    const bx = b.x - bw / 2;
    const by = b.y;
    if (curve === 'straight') return `M ${ax} ${ay} L ${bx} ${by}`;
    if (curve === 'vertical' || (curve === 'cubic' && bx - ax < 18)) {
      const goingDown = b.y >= a.y;
      const sx = a.x;
      const sy = goingDown ? a.y + ah / 2 : a.y - ah / 2;
      const ex = b.x;
      const ey = goingDown ? b.y - bh / 2 : b.y + bh / 2;
      const midY = (sy + ey) / 2;
      return `M ${sx} ${sy} C ${sx} ${midY}, ${ex} ${midY}, ${ex} ${ey}`;
    }
    const dx = Math.max(20, (bx - ax) * 0.5);
    return `M ${ax} ${ay} C ${ax + dx} ${ay}, ${bx - dx} ${by}, ${bx} ${by}`;
  }

  function createFlowGraph(svgEl, config) {
    if (!svgEl) throw new Error('createFlowGraph requires a valid SVG element');
    const nodes = config.nodes || [];
    const edges = config.edges || [];
    const packets = config.packets || [];
    const actions = (config.actions || []).slice().sort((a, b) => a.t - b.t);
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const interactiveListeners = [];

    svgEl.innerHTML = '';
    const defs = createSvgEl('defs');
    defs.innerHTML = `
      <filter id="sk-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="5" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    `;
    svgEl.appendChild(defs);

    const gEdges = createSvgEl('g', { class: 'sk-flow-edges' });
    const gPackets = createSvgEl('g', { class: 'sk-flow-packets' });
    const gNodes = createSvgEl('g', { class: 'sk-flow-nodes' });
    svgEl.append(gEdges, gPackets, gNodes);

    const edgeRefs = new Map();
    for (const e of edges) {
      const src = nodeMap.get(e.from);
      const dst = nodeMap.get(e.to);
      if (!src || !dst) continue;
      const d = e.d || computeEdgePath(src, dst, e.curve || 'cubic');
      const bgPath = createSvgEl('path', {
        d,
        fill: 'none',
        stroke: 'rgba(148,163,184,0.22)',
        'stroke-width': e.width || 2.5,
        'stroke-dasharray': e.dashed ? '6 6' : undefined,
      });
      const fgPath = createSvgEl('path', {
        d,
        fill: 'none',
        stroke: e.color || 'var(--accent)',
        'stroke-width': e.width || 2.8,
        'stroke-linecap': 'round',
      });
      gEdges.append(bgPath, fgPath);
      const len = fgPath.getTotalLength();
      let labelGroup = null;
      if (e.label) {
        const mid = fgPath.getPointAtLength(len * 0.5);
        labelGroup = createSvgEl('g', { transform: `translate(${mid.x}, ${mid.y - 14})` });
        const tw = Math.max(58, e.label.length * 7.5 + 18);
        const pill = createSvgEl('rect', {
          x: -tw / 2, y: -12, width: tw, height: 22, rx: 11,
          fill: 'rgba(10, 12, 20, 0.92)', stroke: 'rgba(148,163,184,0.28)', 'stroke-width': 1,
        });
        const txt = createSvgEl('text', {
          x: 0, y: 3, 'text-anchor': 'middle', fill: '#CBD5E1',
          'font-size': 11, 'font-family': 'var(--font-mono)',
        });
        txt.textContent = e.label;
        labelGroup.append(pill, txt);
        gEdges.appendChild(labelGroup);
      }
      edgeRefs.set(e.id, { spec: e, bgPath, fgPath, len, labelGroup });
    }

    const packetRefs = packets.map((p) => {
      const grp = createSvgEl('g');
      const trailDots = [0.7, 0.45, 0.22].map((alpha, idx) =>
        createSvgEl('circle', {
          r: Math.max(2, (p.size || 6.5) - (idx + 1) * 1.4),
          fill: p.color || 'var(--accent)',
          opacity: alpha * 0.45,
        })
      );
      const head = createSvgEl('circle', {
        r: p.size || 6.5,
        fill: p.color || 'var(--accent)',
        filter: 'url(#sk-glow)',
      });
      grp.append(...trailDots, head);
      gPackets.appendChild(grp);
      return { spec: p, grp, head, trailDots };
    });

    const nodeRefs = new Map();
    for (const n of nodes) {
      const w = n.w || 210;
      const h = n.h || 88;
      const grp = createSvgEl('g', {
        transform: `translate(${n.x}, ${n.y})`,
        style: 'cursor:pointer;',
        'data-node-id': n.id,
      });
      const ripple = createSvgEl('rect', {
        x: -w / 2, y: -h / 2, width: w, height: h, rx: 16,
        fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, opacity: 0,
      });
      const card = createSvgEl('rect', {
        x: -w / 2, y: -h / 2, width: w, height: h, rx: 16,
        fill: 'rgba(16, 21, 35, 0.94)', stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1.5,
      });
      const dot = createSvgEl('circle', { cx: -w / 2 + 22, cy: -h / 2 + 24, r: 5, fill: '#64748B' });
      const title = createSvgEl('text', {
        x: -w / 2 + 36, y: -h / 2 + 29, fill: '#F8FAFC',
        'font-size': 16, 'font-weight': 700, 'font-family': 'var(--font-sans)',
      });
      title.textContent = n.title || n.id;

      const sub = createSvgEl('text', {
        x: -w / 2 + 20, y: 12, fill: '#94A3B8',
        'font-size': 12.5, 'font-family': 'var(--font-mono)',
      });
      sub.textContent = n.subtitle || '';

      const badgeRect = createSvgEl('rect', {
        x: -w / 2 + 20, y: h / 2 - 28, width: Math.max(58, (n.badge || 'READY').length * 7.2 + 16), height: 20, rx: 6,
        fill: 'rgba(56,189,248,0.12)', stroke: 'rgba(56,189,248,0.35)', 'stroke-width': 1,
      });
      const badgeTxt = createSvgEl('text', {
        x: -w / 2 + 28, y: h / 2 - 14, fill: '#38BDF8',
        'font-size': 11, 'font-weight': 600, 'font-family': 'var(--font-mono)',
      });
      badgeTxt.textContent = n.badge || 'READY';

      grp.append(ripple, card, dot, title, sub, badgeRect, badgeTxt);
      gNodes.appendChild(grp);
      nodeRefs.set(n.id, { spec: n, w, h, grp, ripple, card, dot, badgeRect, badgeTxt });
    }

    const STATE_COLORS = {
      idle: { stroke: 'rgba(255,255,255,0.16)', dot: '#64748B', badgeBg: 'rgba(148,163,184,0.12)', badgeFg: '#94A3B8' },
      active: { stroke: '#38BDF8', dot: '#38BDF8', badgeBg: 'rgba(56,189,248,0.18)', badgeFg: '#38BDF8' },
      processing: { stroke: '#F59E0B', dot: '#F59E0B', badgeBg: 'rgba(245,158,11,0.18)', badgeFg: '#FBBF24' },
      success: { stroke: '#10B981', dot: '#10B981', badgeBg: 'rgba(16,185,129,0.18)', badgeFg: '#34D399' },
      error: { stroke: '#EF4444', dot: '#EF4444', badgeBg: 'rgba(239,68,68,0.18)', badgeFg: '#F87171' },
    };

    function update(t) {
      // Reveal nodes
      for (const nRef of nodeRefs.values()) {
        const [n0, n1] = nRef.spec.appearAt || [0, 0.45];
        const p = spring(seg(t, n0, n1));
        nRef.grp.setAttribute('opacity', String(clamp(p)));
        nRef.grp.setAttribute('transform', `translate(${nRef.spec.x}, ${nRef.spec.y}) scale(${lerp(0.88, 1, p).toFixed(4)})`);

        // Apply latest action <= t
        let stateName = nRef.spec.initialState || 'idle';
        let badgeLabel = nRef.spec.badge || 'READY';
        let lastRippleT = -999;
        for (const act of actions) {
          if (act.node === nRef.spec.id && t >= act.t) {
            if (act.state) stateName = act.state;
            if (act.badgeText) badgeLabel = act.badgeText;
            if (act.ripple) lastRippleT = act.t;
          }
        }
        const pal = STATE_COLORS[stateName] || STATE_COLORS.idle;
        nRef.card.setAttribute('stroke', pal.stroke);
        nRef.dot.setAttribute('fill', pal.dot);
        nRef.badgeTxt.textContent = badgeLabel;
        nRef.badgeTxt.setAttribute('fill', pal.badgeFg);
        nRef.badgeRect.setAttribute('fill', pal.badgeBg);
        nRef.badgeRect.setAttribute('stroke', pal.stroke);
        nRef.badgeRect.setAttribute('width', String(Math.max(58, badgeLabel.length * 7.2 + 18)));

        const rp = seg(t, lastRippleT, lastRippleT + 0.55);
        if (lastRippleT >= 0 && rp > 0 && rp < 1) {
          const pad = easeOutExpo(rp) * 20;
          nRef.ripple.setAttribute('x', String(-nRef.w / 2 - pad));
          nRef.ripple.setAttribute('y', String(-nRef.h / 2 - pad));
          nRef.ripple.setAttribute('width', String(nRef.w + pad * 2));
          nRef.ripple.setAttribute('height', String(nRef.h + pad * 2));
          nRef.ripple.setAttribute('opacity', String((1 - rp) * 0.85));
        } else {
          nRef.ripple.setAttribute('opacity', '0');
        }
      }

      // Draw edges
      for (const eRef of edgeRefs.values()) {
        const [d0, d1] = eRef.spec.drawAt || [0.2, 0.9];
        const dp = easeOutExpo(seg(t, d0, d1));
        eRef.fgPath.setAttribute('stroke-dasharray', `${eRef.len}`);
        eRef.fgPath.setAttribute('stroke-dashoffset', `${eRef.len * (1 - dp)}`);
        eRef.bgPath.setAttribute('opacity', String(clamp(dp * 1.4)));
        if (eRef.labelGroup) eRef.labelGroup.setAttribute('opacity', String(clamp((dp - 0.35) / 0.65)));
      }

      // Move packets along Bezier edges
      for (const pRef of packetRefs) {
        const eRef = edgeRefs.get(pRef.spec.edge);
        if (!eRef || t < pRef.spec.t0 || t > pRef.spec.t1) {
          pRef.grp.setAttribute('opacity', '0');
          continue;
        }
        const u = easeInOutCubic(seg(t, pRef.spec.t0, pRef.spec.t1));
        const pos = eRef.fgPath.getPointAtLength(u * eRef.len);
        pRef.grp.setAttribute('opacity', '1');
        pRef.head.setAttribute('cx', pos.x.toFixed(2));
        pRef.head.setAttribute('cy', pos.y.toFixed(2));
        pRef.trailDots.forEach((dot, idx) => {
          const tu = clamp(u - (idx + 1) * 0.035);
          const tp = eRef.fgPath.getPointAtLength(tu * eRef.len);
          dot.setAttribute('cx', tp.x.toFixed(2));
          dot.setAttribute('cy', tp.y.toFixed(2));
        });
      }
    }

    function bindInteractiveClicks(onJumpToTime) {
      for (const [id, nRef] of nodeRefs.entries()) {
        const fn = () => {
          const act = actions.find((a) => a.node === id);
          if (act && typeof onJumpToTime === 'function') onJumpToTime(act.t);
          interactiveListeners.forEach((cb) => cb(id, act || null));
        };
        nRef.grp.addEventListener('click', fn);
      }
    }

    /**
     * Generates a self-contained looping animated SVG string using standard <animateMotion>
     * so designers can drop or preview the data-flow diagram anywhere without JS.
     */
    function toStandaloneSVG(totalDuration = 6) {
      const vb = svgEl.getAttribute('viewBox') || '0 0 1200 680';
      const [, , vbW = 1200, vbH = 680] = vb.split(/\s+/).map(Number);
      const escapeXml = (s) => String(s ?? '').replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

      const edgePaths = [];
      const edgePathLookup = new Map();
      for (const e of edges) {
        const src = nodeMap.get(e.from);
        const dst = nodeMap.get(e.to);
        if (!src || !dst) continue;
        const d = e.d || computeEdgePath(src, dst, e.curve || 'cubic');
        const pid = `edge-${escapeXml(e.id)}`;
        edgePathLookup.set(e.id, { pid, d, spec: e });
        edgePaths.push(
          `<path id="${pid}" d="${d}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="${e.width || 2.5}"/>`,
          `<path d="${d}" fill="none" stroke="${e.color && !String(e.color).startsWith('var(') ? escapeXml(e.color) : '#38BDF8'}" stroke-width="${e.width || 2.8}" stroke-linecap="round" stroke-dasharray="10 10"><animate attributeName="stroke-dashoffset" from="40" to="0" dur="1.4s" repeatCount="indefinite"/></path>`
        );
      }

      const packetNodes = packets.map((p) => {
        const ref = edgePathLookup.get(p.edge);
        if (!ref) return '';
        const col = p.color && !String(p.color).startsWith('var(') ? escapeXml(p.color) : '#38BDF8';
        const dur = Math.max(0.6, Number(((p.t1 - p.t0) || 1.2).toFixed(3)));
        const begin = Math.max(0, Number((p.t0 || 0).toFixed(3)));
        return `<circle r="${p.size || 6.5}" fill="${col}"><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.58 1" keyTimes="0;1"><mpath href="#${ref.pid}"/></animateMotion></circle>`;
      });

      const nodeMarkup = nodes.map((n) => {
        const w = n.w || 210;
        const h = n.h || 88;
        const badgeLabel = n.badge || 'LIVE';
        const badgeW = Math.max(58, String(badgeLabel).length * 7.2 + 18);
        return `<g transform="translate(${n.x}, ${n.y})">
          <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="16" fill="#101523" stroke="#38BDF8" stroke-opacity="0.45" stroke-width="1.5"/>
          <circle cx="${-w / 2 + 22}" cy="${-h / 2 + 24}" r="5" fill="#10B981"/>
          <text x="${-w / 2 + 36}" y="${-h / 2 + 29}" fill="#F8FAFC" font-size="16" font-weight="700" font-family="Inter, Segoe UI, sans-serif">${escapeXml(n.title || n.id)}</text>
          <text x="${-w / 2 + 20}" y="12" fill="#94A3B8" font-size="12.5" font-family="JetBrains Mono, Consolas, monospace">${escapeXml(n.subtitle || '')}</text>
          <rect x="${-w / 2 + 20}" y="${h / 2 - 28}" width="${badgeW}" height="20" rx="6" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" stroke-opacity="0.4"/>
          <text x="${-w / 2 + 28}" y="${h / 2 - 14}" fill="#38BDF8" font-size="11" font-weight="600" font-family="JetBrains Mono, Consolas, monospace">${escapeXml(badgeLabel)}</text>
        </g>`;
      });

      return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}">
  <rect width="100%" height="100%" fill="#070A11"/>
  ${edgePaths.join('\n  ')}
  ${packetNodes.join('\n  ')}
  ${nodeMarkup.join('\n  ')}
</svg>`;
    }

    const api = {
      update,
      bindInteractiveClicks,
      onNodeClick: (cb) => interactiveListeners.push(cb),
      toStandaloneSVG,
    };
    registeredFlowGraphs.push(api);
    return api;
  }

  /* -------------------- Marketing Captions & Text Bounds QA -------------------- */

  function renderKineticCaptions(containerEl, cues, t) {
    if (!containerEl || !Array.isArray(cues)) return;
    const active = cues.find((c) => t >= c.t0 && t <= c.t1);
    if (!active) {
      containerEl.style.opacity = '0';
      containerEl.innerHTML = '';
      return;
    }
    const words = Array.isArray(active.words) ? active.words : String(active.text || '').split(/\s+/).filter(Boolean);
    const segP = seg(t, active.t0, active.t1);
    const activeIdx = Math.min(words.length - 1, Math.floor(segP * words.length));
    const key = `${active.t0}_${activeIdx}`;
    if (containerEl.dataset.capKey !== key) {
      containerEl.dataset.capKey = key;
      containerEl.innerHTML = words
        .map((w, i) => {
          const isCurr = i === activeIdx;
          const isPast = i < activeIdx;
          const bg = isCurr ? 'background:var(--accent);color:#06080E;padding:3px 10px;border-radius:8px;' : '';
          const col = isCurr ? '' : isPast ? 'color:var(--text);' : 'color:rgba(248,250,252,0.52);';
          return `<span style="display:inline-block;margin:0 4px;transition:none;${col}${bg}">${escapeHtml(w)}</span>`;
        })
        .join(' ');
    }
    const pop = spring(seg(t, active.t0, active.t0 + 0.22));
    containerEl.style.opacity = String(clamp(pop));
    containerEl.style.transform = `translate3d(0, ${((1 - pop) * 12).toFixed(2)}px, 0)`;
  }

  /**
   * Checks [data-fit] or overflowing text blocks inside root and returns clipping diagnostics.
   * When autoShrink=true on [data-fit="shrink"], shrinks font-size within minFont until clean.
   */
  function checkTextBounds(root = document) {
    const issues = [];
    const nodes = root.querySelectorAll('[data-fit], h1, h2, h3, p, .caption-box');
    nodes.forEach((el) => {
      if (el.offsetParent === null) return;
      const mode = el.dataset.fit || 'warn';
      const minFont = Number(el.dataset.minFont || 14);
      const cs = getComputedStyle(el);
      const isYClipped = cs.overflowY === 'hidden' || cs.overflowY === 'clip' || Boolean(el.style.height) || Boolean(el.style.maxHeight);
      const hasOverflow = (fontPx) => {
        const xOver = el.scrollWidth > el.clientWidth + 3;
        const yTol = isYClipped ? 3 : Math.ceil(fontPx * 0.35);
        const yOver = el.scrollHeight > el.clientHeight + yTol;
        return xOver || yOver;
      };
      let fs = parseFloat(cs.fontSize || '16');
      let guard = 0;
      while (mode === 'shrink' && hasOverflow(fs) && fs > minFont && guard < 16) {
        fs = Math.max(minFont, fs - 2);
        el.style.fontSize = `${fs}px`;
        guard++;
      }
      if (hasOverflow(fs)) {
        issues.push({
          id: el.id || el.className || el.tagName,
          text: (el.textContent || '').trim().slice(0, 48),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
        });
      }
    });
    return issues;
  }

  /* -------------------- Deterministic Video Sync & DOM Layer Helpers -------------------- */

  /**
   * Deterministically seeks a <video> element to exact timeline timestamp t
   * and awaits browser 'seeked' completion before Chromium captures the frame.
   */
  async function syncVideo(videoEl, t, opts = {}) {
    if (!videoEl || videoEl.dataset.syncFailed === '1') return;
    // Offline renders can afford to wait; interactive playback must stay responsive.
    const rendering = Boolean(globalScope.__STUDIO_RENDERING__);
    const metadataTimeoutMs = Number(opts.metadataTimeoutMs ?? (rendering ? 8000 : 1500));
    const seekTimeoutMs = Number(opts.seekTimeoutMs ?? (rendering ? 5000 : 500));
    const label = videoEl.id ? `#${videoEl.id}` : (videoEl.currentSrc || videoEl.src || '<video>');

    if (videoEl.readyState < 1) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, metadataTimeoutMs);
        const done = () => { clearTimeout(timer); resolve(); };
        videoEl.addEventListener('loadedmetadata', done, { once: true });
        videoEl.addEventListener('error', () => { videoEl.dataset.syncFailed = '1'; done(); }, { once: true });
      });
    }
    if (videoEl.error || videoEl.readyState < 1) {
      videoEl.dataset.syncFailed = '1';
      const reason = videoEl.error
        ? `failed to load (media error ${videoEl.error.code})`
        : `did not load metadata within ${metadataTimeoutMs}ms`;
      console.warn(`[StudioKit.syncVideo] ${label} ${reason}; video sync disabled for the rest of the render.`);
      return;
    }

    const startAt = Number(opts.startAt || 0);
    const rate = Number(opts.rate || 1);
    const localT = Math.max(0, (t - startAt) * rate);
    const dur = Number(videoEl.duration);
    const hasFiniteDur = Number.isFinite(dur) && dur > 0;
    const target = hasFiniteDur
      ? (opts.loop ? (localT % dur) : clamp(localT, 0, Math.max(0, dur - 0.005)))
      : localT;

    if (!videoEl.paused) videoEl.pause();
    if (Math.abs((videoEl.currentTime || 0) - target) < 0.008) return;

    const seeked = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), seekTimeoutMs);
      videoEl.addEventListener('seeked', () => { clearTimeout(timer); resolve(true); }, { once: true });
      videoEl.currentTime = target;
    });
    if (!seeked) {
      console.warn(
        `[StudioKit.syncVideo] ${label} seek to ${target.toFixed(3)}s timed out after ${seekTimeoutMs}ms; ` +
        'this frame may show a stale video image.',
      );
    }
  }

  /**
   * Mounts transparent DOM component PNGs from capture_screen.mjs dom_layers.json
   * inside containerEl ready for StudioKit.updateExplodedStack().
   */
  function mountExplodedDomLayers(containerEl, layersJson, opts = {}) {
    if (!containerEl || !layersJson?.layers?.length) return [];
    const baseDir = String(opts.baseDir || '.').replace(/\/+$/, '');
    const vp = layersJson.viewport || { width: 1280, height: 760 };
    containerEl.innerHTML = '';
    containerEl.style.transformStyle = 'preserve-3d';

    return layersJson.layers.map((ly) => {
      const img = document.createElement('img');
      img.src = `${baseDir}/${ly.file}`;
      img.alt = ly.name || '';
      img.className = 'studio-dom-layer';
      img.dataset.z = String(ly.z ?? 0);
      if (ly.dx !== undefined) img.dataset.dx = String(ly.dx);
      if (ly.dy !== undefined) img.dataset.dy = String(ly.dy);
      img.style.cssText = `
        position:absolute;
        left:${((ly.box.x / vp.width) * 100).toFixed(3)}%;
        top:${((ly.box.y / vp.height) * 100).toFixed(3)}%;
        width:${((ly.box.width / vp.width) * 100).toFixed(3)}%;
        height:${((ly.box.height / vp.height) * 100).toFixed(3)}%;
        border-radius:${opts.radius ?? 14}px;
        border:1px solid rgba(255,255,255,0.14);
        display:block;
      `;
      containerEl.appendChild(img);
      return img;
    });
  }

  /* -------------------- Agency Hardware Mockups, Terminal, Counters & CTA -------------------- */

  function createDeviceFrame(opts = {}) {
    const kind = opts.kind || 'browser';
    const frameEl = document.createElement('div');
    frameEl.className = `studio-frame studio-device-${kind}`;

    if (kind === 'phone') {
      frameEl.style.cssText = `
        position:relative; border-radius:42px; padding:14px;
        background:linear-gradient(145deg, #1E293B, #090C14);
        border:2px solid rgba(255,255,255,0.18);
        box-shadow:0 40px 95px -16px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,255,255,0.2);
      `;
      const screen = document.createElement('div');
      screen.style.cssText = 'position:relative; width:100%; height:100%; border-radius:30px; overflow:hidden; background:#070A10;';
      const island = document.createElement('div');
      island.style.cssText = 'position:absolute; top:12px; left:50%; transform:translateX(-50%); width:96px; height:24px; border-radius:999px; background:#030407; border:1px solid rgba(255,255,255,0.08); z-index:20;';
      screen.appendChild(island);
      const bodyEl = document.createElement('div');
      bodyEl.style.cssText = 'position:relative; width:100%; height:100%;';
      screen.appendChild(bodyEl);
      frameEl.appendChild(screen);
      return { frameEl, bodyEl };
    }

    frameEl.style.cssText = 'display:flex; flex-direction:column; border-radius:18px; background:var(--surface); border:1px solid var(--border); overflow:hidden;';
    const bar = document.createElement('div');
    bar.style.cssText = 'height:40px; padding:0 16px; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,0.08); background:rgba(255,255,255,0.03); flex-shrink:0;';
    const dots = '<div style="display:flex;gap:7px;"><span style="width:11px;height:11px;border-radius:99px;background:#EF4444;opacity:0.85;"></span><span style="width:11px;height:11px;border-radius:99px;background:#F59E0B;opacity:0.85;"></span><span style="width:11px;height:11px;border-radius:99px;background:#10B981;opacity:0.85;"></span></div>';
    const centerText = kind === 'terminal'
      ? escapeHtml(opts.title || 'terminal — zsh')
      : `<span style="padding:4px 16px;border-radius:999px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);">${escapeHtml(opts.url || opts.title || 'app.local')}</span>`;
    bar.innerHTML = `${dots}<div style="font:600 12px/1 var(--font-mono);color:var(--muted);">${centerText}</div><div style="width:48px;"></div>`;

    const bodyEl = document.createElement('div');
    bodyEl.style.cssText = kind === 'terminal'
      ? 'position:relative; flex:1; padding:20px 24px; font:500 16px/1.65 var(--font-mono); color:var(--text); overflow:hidden;'
      : 'position:relative; flex:1; overflow:hidden;';
    frameEl.append(bar, bodyEl);
    return { frameEl, bodyEl };
  }

  function renderTerminalLines(containerEl, lines, t, opts = {}) {
    if (!containerEl || !Array.isArray(lines)) return;
    const cps = Number(opts.cps || 36);
    const toneColors = { cmd: '#F8FAFC', ok: '#34D399', info: '#38BDF8', warn: '#FBBF24', muted: '#94A3B8' };
    const htmlRows = [];

    for (const ln of lines) {
      const t0 = Number(ln.t ?? 0);
      if (t < t0) continue;
      const tone = ln.tone || (ln.cmd ? 'cmd' : 'muted');
      const col = toneColors[tone] || '#CBD5E1';
      if (ln.cmd) {
        const text = String(ln.cmd);
        const chars = Math.min(text.length, Math.floor((t - t0) * cps));
        const typing = chars < text.length;
        const cursor = typing || (ln.cursorUntil && t < ln.cursorUntil)
          ? '<span style="display:inline-block;width:9px;height:1.1em;vertical-align:-2px;background:var(--accent);margin-left:3px;"></span>'
          : '';
        htmlRows.push(`<div style="color:${col};"><span style="color:var(--accent);margin-right:8px;">$</span>${escapeHtml(text.slice(0, chars))}${cursor}</div>`);
      } else {
        const p = easeOutExpo(seg(t, t0, t0 + 0.18));
        htmlRows.push(`<div style="color:${col};opacity:${p.toFixed(2)};transform:translate3d(0,${((1 - p) * 6).toFixed(1)}px,0);">${escapeHtml(ln.text || '')}</div>`);
      }
    }
    containerEl.innerHTML = htmlRows.join('');
  }

  function animateCounter(el, targetValue, progress, opts = {}) {
    if (!el) return;
    const p = easeOutExpo(clamp(progress));
    const cur = lerp(Number(opts.from || 0), Number(targetValue), p);
    const dec = Number(opts.decimals || 0);
    const formatted = dec > 0 ? cur.toFixed(dec) : Math.round(cur).toLocaleString(opts.locale || 'en-US');
    el.textContent = `${opts.prefix || ''}${formatted}${opts.suffix || ''}`;
  }

  /**
   * Draws animated Bezier SVG connectors directly between live HTML DOM elements.
   */
  function drawDomConnectors(svgEl, pairs, progress, opts = {}) {
    if (!svgEl || !Array.isArray(pairs)) return;
    const sRect = svgEl.getBoundingClientRect();
    if (!sRect.width || !sRect.height) return;

    const vb = (svgEl.getAttribute('viewBox') || `0 0 ${sRect.width} ${sRect.height}`).split(/\s+/).map(Number);
    const vbW = vb[2] || sRect.width;
    const vbH = vb[3] || sRect.height;
    const sx = vbW / sRect.width;
    const sy = vbH / sRect.height;
    const p = easeOutExpo(clamp(progress));

    svgEl.innerHTML = '';
    for (const pair of pairs) {
      const aEl = typeof pair.from === 'string' ? document.querySelector(pair.from) : pair.from;
      const bEl = typeof pair.to === 'string' ? document.querySelector(pair.to) : pair.to;
      if (!aEl || !bEl) continue;
      const ar = aEl.getBoundingClientRect();
      const br = bEl.getBoundingClientRect();

      const fromSide = pair.fromSide || 'right';
      const toSide = pair.toSide || 'left';
      const anchorPt = (r, side) => {
        const cx = (r.left + r.width / 2 - sRect.left) * sx;
        const cy = (r.top + r.height / 2 - sRect.top) * sy;
        if (side === 'left') return { x: (r.left - sRect.left) * sx, y: cy };
        if (side === 'right') return { x: (r.right - sRect.left) * sx, y: cy };
        if (side === 'top') return { x: cx, y: (r.top - sRect.top) * sy };
        return { x: cx, y: (r.bottom - sRect.top) * sy };
      };

      const a = anchorPt(ar, fromSide);
      const b = anchorPt(br, toSide);
      const dx = (b.x - a.x) * 0.45;
      const d = (fromSide === 'top' || fromSide === 'bottom')
        ? `M ${a.x} ${a.y} C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y}`
        : `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;

      const path = createSvgEl('path', {
        d, fill: 'none', stroke: pair.color || opts.color || 'var(--accent)',
        'stroke-width': pair.width || 2.5, 'stroke-linecap': 'round',
        'stroke-dasharray': pair.dashed ? '7 7' : undefined,
      });
      svgEl.appendChild(path);
      const len = path.getTotalLength();
      if (!pair.dashed) {
        path.setAttribute('stroke-dasharray', `${len}`);
        path.setAttribute('stroke-dashoffset', `${len * (1 - p)}`);
      } else {
        path.setAttribute('opacity', String(p));
      }
      const dotPos = path.getPointAtLength(len * p);
      svgEl.appendChild(createSvgEl('circle', { cx: dotPos.x, cy: dotPos.y, r: 5, fill: pair.color || opts.color || 'var(--accent)', opacity: p }));
    }
  }

  function renderCTAEndCard(containerEl, spec, progress) {
    if (!containerEl || !spec) return;
    const p = spring(clamp(progress));
    const subP = easeOutExpo(clamp((progress - 0.15) / 0.85));
    if (!containerEl.dataset.ctaBuilt) {
      containerEl.dataset.ctaBuilt = '1';
      containerEl.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:calc(18px * var(--ui-scale));padding:calc(36px * var(--ui-scale));border-radius:24px;background:var(--surface);border:1px solid var(--border);box-shadow:0 36px 90px rgba(0,0,0,0.65);max-width:92%;">
          ${spec.kicker ? `<div style="font:700 calc(13px * var(--ui-scale))/1 var(--font-mono);letter-spacing:0.14em;text-transform:uppercase;color:var(--accent);">${escapeHtml(spec.kicker)}</div>` : ''}
          <h2 data-fit="shrink" style="font-size:calc(52px * var(--ui-scale));font-weight:800;letter-spacing:-0.03em;line-height:1.08;">${escapeHtml(spec.headline || '')}</h2>
          ${spec.sub ? `<p style="font-size:calc(20px * var(--ui-scale));color:var(--muted);max-width:680px;">${escapeHtml(spec.sub)}</p>` : ''}
          <div class="cta-pill" style="margin-top:6px;padding:calc(14px * var(--ui-scale)) calc(28px * var(--ui-scale));border-radius:999px;background:linear-gradient(90deg,var(--accent),var(--accent-2));color:#060911;font:800 calc(18px * var(--ui-scale))/1 var(--font-sans);box-shadow:0 12px 32px rgba(56,189,248,0.35);">${escapeHtml(spec.ctaLabel || 'Get Started')}</div>
          ${spec.url ? `<div style="font:600 calc(14px * var(--ui-scale))/1 var(--font-mono);color:var(--muted);">${escapeHtml(spec.url)}</div>` : ''}
        </div>
      `;
    }
    containerEl.style.opacity = String(clamp(p * 1.4));
    containerEl.style.transform = `translate3d(0, ${((1 - p) * 28).toFixed(2)}px, 0) scale(${lerp(0.92, 1, p).toFixed(4)})`;
    const pill = containerEl.querySelector('.cta-pill');
    if (pill) {
      const pulse = 1 + 0.035 * Math.sin(subP * Math.PI * 3);
      pill.style.transform = `scale(${pulse.toFixed(4)})`;
    }
  }

  /* -------------------- Interactive Prototype Scrubber UI -------------------- */

  function mountInteractiveUI(opts = {}) {
    if (globalScope.__STUDIO_RENDERING__) return null;
    const params = new URLSearchParams(globalScope.location?.search || '');
    if (params.get('render') === '1') return null;

    const duration = Number(opts.duration || 12);
    const fps = Number(opts.fps || 60);
    const totalFrames = Math.max(1, Math.round(duration * fps));
    let playing = opts.autoplay !== false;
    let curT = 0;
    let speed = 1;
    let lastTs = null;
    let safeVisible = params.get('safeZones') === '1';

    const bar = document.createElement('div');
    bar.id = 'studioInteractiveControls';
    bar.style.cssText = `
      position:fixed; left:50%; bottom:18px; transform:translateX(-50%); z-index:9999;
      display:flex; align-items:center; gap:10px; padding:8px 14px; border-radius:999px;
      background:rgba(10,12,20,0.86); backdrop-filter:blur(12px);
      border:1px solid rgba(255,255,255,0.16); color:#F8FAFC;
      font:600 12px/1 'Inter','Segoe UI',system-ui,sans-serif; box-shadow:0 16px 40px rgba(0,0,0,0.55);
    `;

    const btnCss = 'background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#F8FAFC;border-radius:999px;padding:6px 12px;cursor:pointer;font:inherit;';
    bar.innerHTML = `
      <button type="button" data-act="toggle" style="${btnCss}">${playing ? 'Pause' : 'Play'}</button>
      <input type="range" data-act="scrub" min="0" max="${duration}" step="0.016" value="0" style="width:200px;accent-color:#38BDF8;cursor:pointer;" />
      <span data-act="time" style="font-family:monospace;min-width:92px;text-align:center;">0.00s / ${duration.toFixed(2)}s</span>
      <select data-act="aspect" style="background:#0F1320;color:#F8FAFC;border:1px solid rgba(255,255,255,0.18);border-radius:999px;padding:5px 8px;font:inherit;">
        <option value="16:9">16:9</option>
        <option value="9:16">9:16</option>
        <option value="4:5">4:5</option>
        <option value="1:1">1:1</option>
      </select>
      <button type="button" data-act="safe" style="${btnCss}">Safe Zones</button>
      ${opts.getFlowGraph || registeredFlowGraphs.length ? `<button type="button" data-act="svg" style="${btnCss}background:rgba(56,189,248,0.18);border-color:#38BDF8;">Export SVG</button>` : ''}
    `;
    document.body.appendChild(bar);

    const toggleBtn = bar.querySelector('[data-act="toggle"]');
    const scrub = bar.querySelector('[data-act="scrub"]');
    const timeEl = bar.querySelector('[data-act="time"]');
    const aspectSel = bar.querySelector('[data-act="aspect"]');
    const safeBtn = bar.querySelector('[data-act="safe"]');
    const svgBtn = bar.querySelector('[data-act="svg"]');

    if (opts.aspect && ASPECT_PRESETS[opts.aspect]) aspectSel.value = opts.aspect;

    function renderAt(tSec) {
      curT = ((tSec % duration) + duration) % duration;
      const frame = Math.min(totalFrames - 1, Math.round(curT * fps));
      if (typeof globalScope.__setStudioTime === 'function') {
        globalScope.__setStudioTime(curT, frame, totalFrames, fps);
      }
      scrub.value = curT.toFixed(3);
      timeEl.textContent = `${curT.toFixed(2)}s / ${duration.toFixed(2)}s`;
    }

    toggleBtn.addEventListener('click', () => {
      playing = !playing;
      toggleBtn.textContent = playing ? 'Pause' : 'Play';
      lastTs = null;
    });

    scrub.addEventListener('input', () => {
      playing = false;
      toggleBtn.textContent = 'Play';
      renderAt(Number(scrub.value));
    });

    aspectSel.addEventListener('change', () => {
      applyStageFormat(aspectSel.value, { showSafeZones: safeVisible });
      if (typeof opts.onAspectChange === 'function') opts.onAspectChange(aspectSel.value);
      renderAt(curT);
    });

    safeBtn.addEventListener('click', () => {
      safeVisible = !safeVisible;
      toggleSafeZoneOverlay(safeVisible);
    });

    if (svgBtn) {
      svgBtn.addEventListener('click', () => {
        const fg = typeof opts.getFlowGraph === 'function' ? opts.getFlowGraph() : registeredFlowGraphs[0];
        if (!fg) return;
        const blob = new Blob([fg.toStandaloneSVG(duration)], { type: 'image/svg+xml' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'flow-prototype.svg';
        a.click();
      });
    }

    function tick(ts) {
      if (playing) {
        if (lastTs !== null) {
          const dt = Math.min(0.08, (ts - lastTs) / 1000) * speed;
          renderAt(curT + dt);
        }
        lastTs = ts;
      }
      globalScope.requestAnimationFrame(tick);
    }
    renderAt(0);
    globalScope.requestAnimationFrame(tick);

    return { jumpTo: (t) => { renderAt(t); }, setPlaying: (v) => { playing = v; toggleBtn.textContent = v ? 'Pause' : 'Play'; } };
  }

  const StudioKit = {
    ASPECT_PRESETS,
    THEME_PRESETS,
    clamp,
    lerp,
    seg,
    easeOutExpo,
    easeInOutCubic,
    easeOutBack,
    spring,
    cubicBezierPoint,
    resolveAspectSpec,
    applyStageFormat,
    toggleSafeZoneOverlay,
    applyPreset,
    sampleCamera,
    applyCamera,
    autoZoomToCursor,
    renderCursorOverlay,
    syncVideo,
    mountExplodedDomLayers,
    createDeviceFrame,
    renderTerminalLines,
    animateCounter,
    drawDomConnectors,
    renderCTAEndCard,
    updateExplodedStack,
    updateBillboard3D,
    createFlowGraph,
    renderKineticCaptions,
    checkTextBounds,
    mountInteractiveUI,
    getRegisteredFlowGraphs: () => registeredFlowGraphs.slice(),
  };

  globalScope.StudioKit = StudioKit;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = StudioKit;
  }
})(typeof window !== 'undefined' ? window : globalThis);
