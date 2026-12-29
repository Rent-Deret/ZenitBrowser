import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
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
