/**
 * Live Playwright Browser Screen Capture + Auto-Zoom Telemetry + DOM Layer Extractor
 * Runs real user interactions against any local/live web UI or HTML file, saves @2x Retina
 * screenshots, optional individual transparent DOM component PNGs (dom_layers.json),
 * optional live video recording (--record-video, via Playwright or CDP + system FFmpeg),
 * and cursor_track.json.
 *
 * Usage:
 *   node capture_screen.mjs --plan plan.json --out-dir ./captures
 *   node capture_screen.mjs --url http://localhost:3000 --layers "#sidebar,#hero-card" --record-video --out-dir ./captures
 */

import * as fs from 'fs';
import * as path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { findChromium, findFfmpeg } from './studio_common.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

function parseArgs(argv) {
  const out = { width: 1280, height: 760, scale: 2, waitMs: 500, layers: [], recordVideo: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--plan') out.plan = argv[++i];
    else if (a === '--url') out.url = argv[++i];
    else if (a === '--html') out.htmlFile = argv[++i];
    else if (a === '--out-dir') out.outDir = argv[++i];
    else if (a === '--width') out.width = Number(argv[++i]);
    else if (a === '--height') out.height = Number(argv[++i]);
    else if (a === '--scale') out.scale = Number(argv[++i]);
    else if (a === '--wait-ms') out.waitMs = Number(argv[++i]);
    else if (a === '--record-video') out.recordVideo = true;
    else if (a === '--layers') {
      out.layers = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  if (!out.outDir || (!out.plan && !out.url && !out.htmlFile)) {
    console.error('Usage: node capture_screen.mjs (--plan plan.json | --url https://... | --html page.html) --out-dir <dir>');
    process.exit(1);
  }
  return out;
}

async function captureLayer(page, outDir, spec, vpW, vpH, idx) {
  const selector = typeof spec === 'string' ? spec : spec.selector;
  const rawName = (typeof spec === 'object' && spec.name) ? spec.name : selector;
  const safeName = String(rawName || `layer_${idx}`).replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '') || `layer_${idx}`;
  const loc = page.locator(selector).first();
  const box = await loc.boundingBox();
  if (!box) {
    console.warn(`WARN: layer selector not visible/found: ${selector}`);
    return null;
  }
  const fileName = `layer_${safeName}.png`;
  const outFile = path.join(outDir, fileName);
  await loc.screenshot({ path: outFile, type: 'png', omitBackground: spec?.omitBackground ?? true });
  return {
    name: safeName,
    file: fileName,
    selector,
    z: typeof spec === 'object' && spec.z !== undefined ? spec.z : idx * 50,
    box,
    xNorm: Number(((box.x + box.width / 2) / vpW).toFixed(4)),
    yNorm: Number(((box.y + box.height / 2) / vpH).toFixed(4)),
    wNorm: Number((box.width / vpW).toFixed(4)),
    hNorm: Number((box.height / vpH).toFixed(4)),
  };
}

/**
 * Fallback live video recorder using CDP Page.startScreencast + system FFmpeg
 * when Playwright's bundled ffmpeg-win64.exe is not installed.
 */
async function startCdpScreencast(context, page, outFile, maxSize = {}) {
  const ff = findFfmpeg();
  // Always capture screen-video recordings as VP8 WebM with frequent keyframes (-g 10)
  // so open-source Playwright Chromium can decode and frame-seek them inside <video>.
  const finalOut = outFile.toLowerCase().endsWith('.webm') ? outFile : outFile.replace(/\.[^.]+$/, '.webm');
  const ffArgs = [
    '-y', '-use_wallclock_as_timestamps', '1', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', 'pipe:0',
    '-fps_mode', 'vfr', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
    '-c:v', 'libvpx', '-b:v', '6M', '-crf', '10', '-g', '10', '-deadline', 'realtime', '-cpu-used', '4',
    '-pix_fmt', 'yuv420p', finalOut,
  ];

  const proc = spawn(ff.exe, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  const closed = new Promise((resolve) => proc.once('close', resolve));
  let frameCount = 0;
  let lastBuf = null;
  const cdp = await context.newCDPSession(page);

  cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
    lastBuf = Buffer.from(data, 'base64');
    frameCount++;
    if (!proc.stdin.destroyed) proc.stdin.write(lastBuf);
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });

  // Without maxWidth/maxHeight Chromium emits CSS-pixel (1x) frames; request device pixels
  // so the recording matches the @2x screenshots and stays sharp under auto-zoom.
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 90,
    everyNthFrame: 1,
    ...(maxSize.width ? { maxWidth: Math.round(maxSize.width) } : {}),
    ...(maxSize.height ? { maxHeight: Math.round(maxSize.height) } : {}),
  });
  return {
    outFile: finalOut,
    stop: async () => {
      await cdp.send('Page.stopScreencast').catch(() => {});
      if (frameCount === 0) {
        const snap = await page.screenshot({ type: 'jpeg', quality: 90 });
        if (!proc.stdin.destroyed) proc.stdin.write(snap);
      } else if (frameCount === 1 && lastBuf && !proc.stdin.destroyed) {
        proc.stdin.write(lastBuf);
      }
      if (!proc.stdin.destroyed) proc.stdin.end();
      await closed;
      return path.basename(finalOut);
    },
  };
}

async function main() {
  const args = parseArgs(process.argv);
  const outDir = path.resolve(args.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const plan = args.plan
    ? JSON.parse(fs.readFileSync(path.resolve(args.plan), 'utf8').replace(/^\uFEFF/, ''))
    : {
        width: args.width,
        height: args.height,
        scale: args.scale,
        url: args.url,
        html: args.htmlFile ? fs.readFileSync(path.resolve(args.htmlFile), 'utf8') : undefined,
        recordVideo: args.recordVideo,
        // CLI --layers are appended once below via extraLayers; don't duplicate them here.
        layers: [],
        steps: [
          { action: 'wait', ms: args.waitMs },
          { action: 'shot', name: 'main' },
        ],
      };

  const vpW = plan.width || args.width;
  const vpH = plan.height || args.height;
  const scale = plan.scale || args.scale;
  const recordVideo = Boolean(args.recordVideo || plan.recordVideo);

  const chromiumExe = findChromium();
  const browser = await chromium.launch({
    ...(chromiumExe ? { executablePath: chromiumExe } : {}),
    // CDP screencast frames ignore the emulated deviceScaleFactor and arrive at 1x;
    // forcing the browser DPR makes --record-video match the @2x screenshots.
    ...(recordVideo && scale !== 1 ? { args: [`--force-device-scale-factor=${scale}`] } : {}),
  });
  const context = await browser.newContext({
    viewport: { width: vpW, height: vpH },
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();

  const events = [];
  const domLayers = [];
  let cdpRecorder = null;
  let t0 = Date.now();
  const elapsedSec = () => Number(((Date.now() - t0) / 1000).toFixed(3));

  try {
    if (plan.url) {
      await page.goto(plan.url, { waitUntil: 'networkidle' });
    } else if (plan.html) {
      await page.setContent(plan.html, { waitUntil: 'load' });
    } else if (args.htmlFile) {
      await page.setContent(fs.readFileSync(path.resolve(args.htmlFile), 'utf8'), { waitUntil: 'load' });
    }
    await page.evaluate(() => document.fonts?.ready);

    // Start screencast after initial document load so frame 0 is never a blank white tab.
    if (recordVideo) {
      cdpRecorder = await startCdpScreencast(context, page, path.join(outDir, plan.videoName || 'recording.webm'), {
        width: vpW * scale,
        height: vpH * scale,
      });
      t0 = Date.now();
    }

    for (const step of plan.steps || []) {
      if (step.action === 'wait') {
        await page.waitForTimeout(step.ms || 300);
      } else if (step.action === 'move' || step.action === 'click' || step.action === 'hover') {
        let tx = step.x ?? vpW / 2;
        let ty = step.y ?? vpH / 2;
        let box = null;
        if (step.selector) {
          const loc = page.locator(step.selector).first();
          box = await loc.boundingBox();
          if (box) {
            tx = box.x + box.width * (step.anchorX ?? 0.5);
            ty = box.y + box.height * (step.anchorY ?? 0.5);
          }
        }
        await page.mouse.move(tx, ty, { steps: step.steps || 14 });
        if (step.action === 'click') {
          await page.mouse.click(tx, ty);
        }
        events.push({
          t: elapsedSec(),
          action: step.action,
          xNorm: Number((tx / vpW).toFixed(4)),
          yNorm: Number((ty / vpH).toFixed(4)),
          xPx: Math.round(tx),
          yPx: Math.round(ty),
          selector: step.selector || null,
          box,
        });
      } else if (step.action === 'type') {
        if (step.selector) await page.locator(step.selector).first().focus();
        await page.keyboard.type(step.text || '', { delay: step.delay ?? 35 });
        events.push({ t: elapsedSec(), action: 'type', selector: step.selector || null, len: (step.text || '').length });
      } else if (step.action === 'scroll') {
        await page.mouse.wheel(step.dx || 0, step.dy || 400);
        await page.waitForTimeout(step.ms || 350);
        events.push({ t: elapsedSec(), action: 'scroll', dy: step.dy || 400 });
      } else if (step.action === 'shot') {
        const name = String(step.name || `shot_${events.length}`).replace(/[^a-zA-Z0-9_-]/g, '_');
        const outFile = path.join(outDir, `${name}.png`);
        await page.screenshot({ path: outFile, type: 'png' });
        events.push({ t: elapsedSec(), action: 'shot', file: `${name}.png` });
      } else if (step.action === 'layer') {
        const info = await captureLayer(page, outDir, step, vpW, vpH, domLayers.length);
        if (info) {
          domLayers.push(info);
          events.push({ t: elapsedSec(), action: 'layer', file: info.file, selector: info.selector });
        }
      }
    }

    const extraLayers = [...(plan.layers || []), ...args.layers];
    for (const lSpec of extraLayers) {
      const info = await captureLayer(page, outDir, lSpec, vpW, vpH, domLayers.length);
      if (info) domLayers.push(info);
    }

    const track = { viewport: { width: vpW, height: vpH, scale }, events };
    fs.writeFileSync(path.join(outDir, 'cursor_track.json'), JSON.stringify(track, null, 2));
    if (domLayers.length) {
      fs.writeFileSync(path.join(outDir, 'dom_layers.json'), JSON.stringify({ viewport: track.viewport, layers: domLayers }, null, 2));
    }

    let videoFile = null;
    if (cdpRecorder) {
      videoFile = await cdpRecorder.stop();
      cdpRecorder = null;
    }
    await context.close();

    console.log(
      `OK: captured ${events.filter((e) => e.action === 'shot').length} shots, ${domLayers.length} layers, ${events.length} events` +
      (videoFile ? `, video=${videoFile}` : '') +
      ` in ${outDir}`,
    );
  } finally {
    if (cdpRecorder) {
      await cdpRecorder.stop().catch(() => {});
    }
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
