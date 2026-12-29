import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLiveHostReport,
  emptyCapabilities,
  meetsMinimumBaseline,
  scoreCapabilities,
  selectBestRuntime,
} from './runtimeDetector';

test('rejects runtimes missing mandatory sandboxing or private contexts', () => {
  const insecure = emptyCapabilities();
  insecure.cookieManagement = true;
  insecure.cacheClearing = true;
  insecure.privateEphemeralContexts = true;
  assert.equal(meetsMinimumBaseline(insecure), false);

  const report = selectBestRuntime('Linux', 'x86_64', [
    {
      vendor: 'webkitgtk',
      displayName: 'WebKitGTK',
      available: true,
      version: '2.46',
      minimumVersion: '2.40',
      apiCompatible: true,
      capabilities: insecure,
      missingDependencies: [],
      installInstructions: '',
    },
  ]);
  assert.equal(report.selectedVendor, null);
});

test('selects highest capability score among compatible runtimes', () => {
  const base = {
    ...emptyCapabilities(),
    hardwareSandboxing: true,
    privateEphemeralContexts: true,
    cookieManagement: true,
    cacheClearing: true,
  };
  const richer = {
    ...base,
    contentBlockerRules: true,
    customCssInjection: true,
    userscriptInjection: true,
  };
  assert.ok(scoreCapabilities(richer) > scoreCapabilities(base));

  const report = selectBestRuntime('Linux', 'x86_64', [
    {
      vendor: 'webview2',
      displayName: 'WebView2',
      available: true,
      version: '132',
      minimumVersion: '110',
      apiCompatible: true,
      capabilities: base,
      missingDependencies: [],
      installInstructions: '',
    },
    {
      vendor: 'webkitgtk',
      displayName: 'WebKitGTK',
      available: true,
      version: '2.46',
      minimumVersion: '2.40',
      apiCompatible: true,
      capabilities: richer,
      missingDependencies: [],
      installInstructions: '',
    },
  ]);
  assert.equal(report.selectedVendor, 'webkitgtk');
});

test('buildLiveHostReport honestly reports missing WebKitGTK and Rust toolchain', () => {
  const report = buildLiveHostReport({
    probedAt: '2026-12-28T00:00:00.000Z',
    osPlatform: 'linux',
    osType: 'Linux',
    osRelease: '4.19.0',
    arch: 'x64',
    hostname: 'host-runtime',
    display: { wayland: false, x11: false },
    runtimes: { webkitgtkPath: null, gtk4Path: null },
    toolchains: {
      rustc: { present: false, path: null },
      cargo: { present: false, path: null },
      pkgConfig: { present: false, path: null },
      sqlite3: { present: false, path: null },
      node: { present: true, path: '/usr/local/bin/node' },
    },
  });
  assert.equal(report.selectedVendor, null);
  assert.ok(report.candidates[0].missingDependencies.length >= 2);
});
