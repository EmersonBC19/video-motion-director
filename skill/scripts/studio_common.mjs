/**
 * Shared Node.js runtime helpers for Video Motion Director scripts
 * (Chromium discovery, aspect-ratio map, and safe local static file server).
 */

import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import { execSync } from 'child_process';

export const ASPECT_MAP = {
  '16:9': { width: 1920, height: 1080 },
  '4k': { width: 3840, height: 2160 },
  '9:16': { width: 1080, height: 1920 },
  '4:5': { width: 1080, height: 1350 },
  '1:1': { width: 1080, height: 1080 },
};

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
};

/**
 * Static-server fallbacks so a stage copied to any workdir can still load the bundled
 * studio_kit.js and the bundled OFL fonts in ./fonts without copying them alongside.
 */
export function bundledAssetFallbacks(scriptsDir) {
  const map = { 'studio_kit.js': path.join(scriptsDir, 'studio_kit.js') };
  const fontsDir = path.join(scriptsDir, 'fonts');
  if (fs.existsSync(fontsDir)) {
    for (const f of fs.readdirSync(fontsDir)) {
      if (f.toLowerCase().endsWith('.woff2')) map[f] = path.join(fontsDir, f);
    }
  }
  return map;
}

/**
 * Resolves a local Chromium/Chrome/Edge executable from env, ms-playwright cache, or system paths.
 */
export function findChromium() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  const roots = [];
  if (process.env.LOCALAPPDATA) roots.push(path.join(process.env.LOCALAPPDATA, 'ms-playwright'));
  roots.push(path.join(os.homedir(), '.cache', 'ms-playwright'));

  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    const dirs = fs.readdirSync(r).filter((d) => /^chromium-\d+/.test(d)).sort().reverse();
    for (const d of dirs) {
      const candidates = [
        path.join(r, d, 'chrome-win64', 'chrome.exe'),
        path.join(r, d, 'chrome-win', 'chrome.exe'),
        path.join(r, d, 'chrome-linux', 'chrome'),
        path.join(r, d, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) return c;
      }
    }
  }
  const systemBins = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return systemBins.find((b) => fs.existsSync(b)) || undefined;
}

/**
 * Resolves full FFmpeg from env/PATH/WinGet, falling back to Playwright's bundled VP8 FFmpeg.
 */
export function findFfmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return { exe: process.env.FFMPEG_PATH, isFull: true };
  }
  try {
    const cmd = process.platform === 'win32' ? 'where.exe ffmpeg' : 'which ffmpeg';
    const found = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s && fs.existsSync(s));
    if (found) return { exe: found, isFull: true };
  } catch {
    // fallback below
  }
  if (process.env.LOCALAPPDATA) {
    const pkgDir = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(pkgDir)) {
      for (const d of fs.readdirSync(pkgDir)) {
        if (!d.includes('FFmpeg')) continue;
        const sub = path.join(pkgDir, d);
        for (const inner of fs.readdirSync(sub)) {
          const bin = path.join(sub, inner, 'bin', 'ffmpeg.exe');
          if (fs.existsSync(bin)) return { exe: bin, isFull: true };
        }
      }
    }
    const msPw = path.join(process.env.LOCALAPPDATA, 'ms-playwright');
    if (fs.existsSync(msPw)) {
      const fdirs = fs.readdirSync(msPw).filter((d) => d.startsWith('ffmpeg-')).sort().reverse();
      for (const fd of fdirs) {
        const bin = path.join(msPw, fd, process.platform === 'win32' ? 'ffmpeg-win64.exe' : 'ffmpeg-linux');
        if (fs.existsSync(bin)) return { exe: bin, isFull: false };
      }
    }
  }
  throw new Error('No FFmpeg binary found. Install Gyan.FFmpeg via winget or install Playwright ffmpeg.');
}

/**
 * Starts an ephemeral localhost HTTP server serving rootDir with optional filename fallbacks.
 */
export function startStaticServer(rootDir, options = {}) {
  const absRoot = path.resolve(rootDir);
  const fallbackFiles = options.fallbackFiles || {};
  const defaultFile = options.defaultFile || 'index.html';

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      // Chromium always asks for a favicon; answer quietly so it doesn't show up as a stage 404.
      if (urlPath === '/favicon.ico') {
        res.statusCode = 204;
        res.end();
        return;
      }
      const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let fullPath = path.resolve(absRoot, safeRel === path.sep ? defaultFile : safeRel.replace(/^[/\\]+/, ''));

      const relToRoot = path.relative(absRoot, fullPath);
      const insideRoot = relToRoot !== '' && !relToRoot.startsWith('..') && !path.isAbsolute(relToRoot);
      if (!insideRoot || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        const baseName = path.basename(safeRel);
        if (fallbackFiles[baseName] && fs.existsSync(fallbackFiles[baseName])) {
          fullPath = fallbackFiles[baseName];
        } else {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
      }
      const ext = path.extname(fullPath).toLowerCase();
      const stat = fs.statSync(fullPath);
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      res.setHeader('Content-Type', mime);
      res.setHeader('Accept-Ranges', 'bytes');

      const range = req.headers.range;
      if (range && range.startsWith('bytes=')) {
        const [startStr, endStr] = range.replace('bytes=', '').split('-');
        const start = startStr ? parseInt(startStr, 10) : 0;
        const end = endStr ? Math.min(stat.size - 1, parseInt(endStr, 10)) : stat.size - 1;
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
          res.statusCode = 416;
          res.setHeader('Content-Range', `bytes */${stat.size}`);
          res.end();
          return;
        }
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }

      res.setHeader('Content-Length', String(stat.size));
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}
