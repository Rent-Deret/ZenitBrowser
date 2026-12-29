import { execFileSync } from 'node:child_process';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const REPO_ROOT = path.resolve(process.cwd(), 'ZenitBrowser');

interface RepoNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  children?: RepoNode[];
}

function checkBinary(name: string): { present: boolean; path: string | null } {
  try {
    const out = execFileSync('which', [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return { present: Boolean(out), path: out || null };
  } catch {
    return { present: false, path: null };
  }
}

function checkFirstExisting(paths: string[]): string | null {
  for (const candidate of paths) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

function parseFramePolicy(
  xFrameOptions: string | null,
  csp: string | null,
): { embeddable: boolean; reason: string | null } {
  if (xFrameOptions) {
    const val = xFrameOptions.trim().toLowerCase();
    if (val === 'deny' || val === 'sameorigin' || val.startsWith('allow-from')) {
      return {
        embeddable: false,
        reason: `Blocked by server header X-Frame-Options: ${xFrameOptions.trim()}`,
      };
    }
  }
  if (csp) {
    const match = csp.match(/frame-ancestors\s+([^;]+)/i);
    if (match) {
      const rule = match[1].trim().toLowerCase();
      if (!rule.includes('*') && (rule.includes("'none'") || rule.includes("'self'") || rule.startsWith('https://'))) {
        return {
          embeddable: false,
          reason: `Blocked by Content-Security-Policy: frame-ancestors ${match[1].trim()}`,
        };
      }
    }
  }
  return { embeddable: true, reason: null };
}

function buildRepoTree(dirPath: string, relBase = ''): RepoNode[] {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  const nodes: RepoNode[] = [];
  for (const entry of entries) {
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      nodes.push({
        name: entry.name,
        path: relPath,
        type: 'dir',
        children: buildRepoTree(fullPath, relPath),
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      nodes.push({
        name: entry.name,
        path: relPath,
        type: 'file',
        size: stat.size,
      });
    }
  }
  return nodes;
}

function safeResolveRepoFile(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== 'string' || rawPath.includes('\0')) {
    return null;
  }
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolved = path.resolve(REPO_ROOT, normalized);
  if (!resolved.startsWith(REPO_ROOT + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return null;
  }
  const realRoot = fs.realpathSync(REPO_ROOT);
  const realTarget = fs.realpathSync(resolved);
  if (!realTarget.startsWith(realRoot + path.sep)) {
    return null;
  }
  return realTarget;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/host-probe', (_req, res) => {
    const webkitLib = checkFirstExisting([
      '/usr/lib/x86_64-linux-gnu/libwebkitgtk-6.0.so.4',
      '/usr/lib/x86_64-linux-gnu/libwebkit2gtk-4.1.so.0',
      '/usr/lib/x86_64-linux-gnu/libwebkit2gtk-4.0.so.37',
      '/usr/lib/aarch64-linux-gnu/libwebkitgtk-6.0.so.4',
      '/usr/lib/libwebkitgtk-6.0.so.4',
      '/usr/lib64/libwebkitgtk-6.0.so.4',
    ]);
    const gtk4Lib = checkFirstExisting([
      '/usr/lib/x86_64-linux-gnu/libgtk-4.so.1',
      '/usr/lib/aarch64-linux-gnu/libgtk-4.so.1',
      '/usr/lib/libgtk-4.so.1',
      '/usr/lib64/libgtk-4.so.1',
    ]);

    const rustc = checkBinary('rustc');
    const cargo = checkBinary('cargo');
    const pkgConfig = checkBinary('pkg-config');
    const sqlite3 = checkBinary('sqlite3');
    const node = checkBinary('node');

    res.json({
      probedAt: new Date().toISOString(),
      osPlatform: process.platform,
      osType: os.type(),
      osRelease: os.release(),
      arch: process.arch,
      hostname: 'host-runtime',
      display: {
        wayland: Boolean(process.env.WAYLAND_DISPLAY),
        x11: Boolean(process.env.DISPLAY),
      },
      runtimes: {
        webkitgtkPath: webkitLib,
        gtk4Path: gtk4Lib,
      },
      toolchains: {
        rustc,
        cargo,
        pkgConfig,
        sqlite3,
        node,
      },
    });
  });

  // SSRF-safe header inspector returning real HTTP/TLS/frame policy metadata
  app.get('/api/inspect-url', async (req, res) => {
    const raw = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid URL format.' });
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      res.status(400).json({ ok: false, error: 'Only http:// and https:// URLs can be inspected.' });
      return;
    }

    try {
      const addresses = await dns.lookup(parsed.hostname, { all: true });
      if (addresses.length === 0 || addresses.some((a) => isPrivateOrReservedIp(a.address))) {
        res.status(403).json({
          ok: false,
          reachable: false,
          error: 'Inspection blocked for private, loopback, or reserved IP addresses.',
        });
        return;
      }
    } catch {
      res.json({
        ok: true,
        reachable: false,
        finalUrl: parsed.toString(),
        status: null,
        https: parsed.protocol === 'https:',
        xFrameOptions: null,
        cspFrameAncestors: null,
        embeddable: true,
        frameReason: null,
        error: 'DNS lookup failed or outbound network unavailable in this sandbox.',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ZenitBrowser-Inspector/0.2',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        },
      });
      const finalUrl = response.url || parsed.toString();
      const xfo = response.headers.get('x-frame-options');
      const csp = response.headers.get('content-security-policy');
      const framePolicy = parseFramePolicy(xfo, csp);
      let title: string | null = null;

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        const chunk = (await response.text()).slice(0, 16384);
        const match = chunk.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
        if (match) title = match[1].trim();
      } else {
        await response.body?.cancel();
      }

      const cspMatch = csp?.match(/frame-ancestors\s+([^;]+)/i);

      res.json({
        ok: true,
        reachable: true,
        finalUrl,
        status: response.status,
        contentType,
        title,
        https: finalUrl.startsWith('https://'),
        xFrameOptions: xfo,
        cspFrameAncestors: cspMatch ? cspMatch[1].trim() : null,
        embeddable: framePolicy.embeddable,
        frameReason: framePolicy.reason,
        error: null,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Request timed out after 5s.'
          : 'Unable to reach remote host from this container.';
      res.json({
        ok: true,
        reachable: false,
        finalUrl: parsed.toString(),
        status: null,
        https: parsed.protocol === 'https:',
        xFrameOptions: null,
        cspFrameAncestors: null,
        embeddable: true,
        frameReason: null,
        error: message,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  // SSRF-safe page source & offline snapshot fetcher (capped at 256 KB)
  app.get('/api/page-source', async (req, res) => {
    const raw = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid URL format.' });
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      res.status(400).json({ ok: false, error: 'Only http:// and https:// URLs can be fetched.' });
      return;
    }

    try {
      const addresses = await dns.lookup(parsed.hostname, { all: true });
      if (addresses.length === 0 || addresses.some((a) => isPrivateOrReservedIp(a.address))) {
        res.status(403).json({
          ok: false,
          error: 'Source fetch blocked for private, loopback, or reserved IP addresses.',
        });
        return;
      }
    } catch {
      res.json({
        ok: false,
        url: parsed.toString(),
        error: 'DNS lookup failed or outbound network unavailable in this environment.',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const MAX_BYTES = 256 * 1024;
    try {
      const response = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ZenitBrowser-SourceViewer/0.2',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        },
      });
      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();
      const encoder = new TextEncoder();
      const totalBytes = encoder.encode(rawText).byteLength;
      const truncated = rawText.length > MAX_BYTES;
      const html = truncated ? rawText.slice(0, MAX_BYTES) : rawText;
      const titleMatch = html.match(/<title[^>]*>([^<]{1,140})<\/title>/i);

      res.json({
        ok: true,
        url: parsed.toString(),
        finalUrl: response.url || parsed.toString(),
        status: response.status,
        contentType,
        title: titleMatch ? titleMatch[1].trim() : null,
        bytes: totalBytes,
        truncated,
        html,
        error: null,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Page source request timed out after 7s.'
          : 'Unable to fetch remote page source from this container.';
      res.json({ ok: false, url: parsed.toString(), error: message });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/repo/tree', (_req, res) => {
    try {
      const tree = buildRepoTree(REPO_ROOT);
      res.json({ root: 'ZenitBrowser', tree });
    } catch {
      res.status(500).json({ error: 'Unable to read ZenitBrowser repository tree.' });
    }
  });

  app.get('/api/repo/file', (req, res) => {
    const filePath = typeof req.query.path === 'string' ? req.query.path : '';
    const resolved = safeResolveRepoFile(filePath);
    if (!resolved) {
      res.status(404).json({ error: 'File not found or path rejected.' });
      return;
    }
    try {
      const content = fs.readFileSync(resolved, 'utf8');
      const stat = fs.statSync(resolved);
      res.json({
        path: filePath.replace(/^\/+/, ''),
        size: stat.size,
        content,
      });
    } catch {
      res.status(500).json({ error: 'Failed to read requested file.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZenitBrowser shell server listening on http://localhost:${PORT}`);
  });
}

startServer();
