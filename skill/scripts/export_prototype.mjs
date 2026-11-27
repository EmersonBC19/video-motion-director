/**
 * Interactive HTML Prototype & Standalone Animated SVG Exporter
 * Bundles a stage.html + studio_kit.js + local raster/SVG assets into a single portable
 * interactive HTML file (with timeline scrubber, format previewer, and click triggers),
 * and optionally extracts any StudioKit FlowGraph into a standalone animated .svg file.
 *
 * Usage:
 *   node export_prototype.mjs --stage stage.html --out prototype.html
 *   node export_prototype.mjs --stage stage.html --out prototype.html --svg-out flow.svg --duration 10
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { bundledAssetFallbacks, findChromium, startStaticServer } from './studio_common.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

function parseArgs(argv) {
  const out = { inlineAssets: true, duration: 10 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--stage') out.stage = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--svg-out') out.svgOut = argv[++i];
    else if (a === '--duration') out.duration = Number(argv[++i]);
    else if (a === '--no-inline-assets') out.inlineAssets = false;
  }
  if (!out.stage || (!out.out && !out.svgOut)) {
    console.error('Usage: node export_prototype.mjs --stage stage.html (--out prototype.html | --svg-out flow.svg)');
    process.exit(1);
  }
  return out;
}

const MIME_DATA = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
};

function bundleHtmlPrototype(stagePath, inlineAssets) {
  const stageDir = path.dirname(stagePath);
  let html = fs.readFileSync(stagePath, 'utf8');

  // Inline studio_kit.js from stageDir or sibling scripts/ directory
  const localKit = path.join(stageDir, 'studio_kit.js');
  const bundledKit = path.join(__dirname, 'studio_kit.js');
  const kitPath = fs.existsSync(localKit) ? localKit : bundledKit;
  if (fs.existsSync(kitPath)) {
    const kitCode = fs.readFileSync(kitPath, 'utf8').replace(/<\/script>/gi, '<\\/script>');
    html = html.replace(
      /<script\b[^>]*\bsrc=["'](?:\.\/)?studio_kit\.js["'][^>]*>\s*<\/script>/gi,
      () => `<script>\n${kitCode}\n</script>`,
    );
  }

  // Inline local relative images as base64 data URIs so file:// prototypes stay self-contained
  if (inlineAssets) {
    html = html.replace(/(src=["'])([^"']+)(["'])/gi, (full, pre, ref, post) => {
      if (/^(https?:|data:|blob:|#)/i.test(ref)) return full;
      const cleanRef = ref.split('?')[0].split('#')[0];
      const absAsset = path.resolve(stageDir, cleanRef);
      const ext = path.extname(absAsset).toLowerCase();
      if (!MIME_DATA[ext] || !fs.existsSync(absAsset) || fs.statSync(absAsset).isDirectory()) return full;
      const b64 = fs.readFileSync(absAsset).toString('base64');
      return `${pre}data:${MIME_DATA[ext]};base64,${b64}${post}`;
    });
  }

  // Always inline woff2 fonts referenced from CSS url(...) (stage-local first, then the bundled
  // ./fonts) so the single-file prototype keeps its typography when opened via file://.
  const fontFallbacks = bundledAssetFallbacks(__dirname);
  html = html.replace(/url\((["']?)([^"')]+\.woff2)\1\)/gi, (full, _q, ref) => {
    if (/^(https?:|data:|blob:)/i.test(ref)) return full;
    const local = path.resolve(stageDir, ref.split('?')[0].split('#')[0]);
    const src = fs.existsSync(local) ? local : fontFallbacks[path.basename(local)];
    if (!src || !fs.existsSync(src)) return full;
    return `url("data:font/woff2;base64,${fs.readFileSync(src).toString('base64')}")`;
  });
  return html;
}

async function extractFlowSvg(stagePath, duration) {
  const { chromium } = require('playwright-core');
  const stageDir = path.dirname(stagePath);
  const stageName = path.basename(stagePath);

  const { server, baseUrl } = await startStaticServer(stageDir, {
    defaultFile: stageName,
    fallbackFiles: bundledAssetFallbacks(__dirname),
  });
  const exe = findChromium();
  const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}) });

  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.goto(`${baseUrl}/${encodeURIComponent(stageName)}?render=1`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts?.ready);
    const svgs = await page.evaluate((dur) => {
      const graphs = window.StudioKit?.getRegisteredFlowGraphs?.() || [];
      return graphs.map((g) => g.toStandaloneSVG(dur));
    }, duration);
    return svgs;
  } finally {
    await browser.close();
    server.close();
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const stagePath = path.resolve(args.stage);
  if (!fs.existsSync(stagePath)) {
    console.error(`Stage not found: ${stagePath}`);
    process.exit(1);
  }

  if (args.out) {
    const outPath = path.resolve(args.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const bundled = bundleHtmlPrototype(stagePath, args.inlineAssets);
    fs.writeFileSync(outPath, bundled, 'utf8');
    console.log(`OK: interactive prototype exported -> ${outPath} (${(bundled.length / 1024).toFixed(1)} KB)`);
  }

  if (args.svgOut) {
    const svgPath = path.resolve(args.svgOut);
    fs.mkdirSync(path.dirname(svgPath), { recursive: true });
    const svgs = await extractFlowSvg(stagePath, args.duration);
    if (!svgs.length) {
      console.warn('WARN: No StudioKit FlowGraph registered in stage; no SVG exported.');
    } else {
      fs.writeFileSync(svgPath, svgs[0], 'utf8');
      console.log(`OK: standalone animated SVG exported -> ${svgPath} (${svgs.length} graph(s) found)`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
