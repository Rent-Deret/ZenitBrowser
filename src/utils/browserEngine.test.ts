import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SETTINGS,
  createDownloadEntry,
  createTab,
  exportBookmarksToNetscapeHtml,
  matchesTrackerDomain,
  navigateTab,
  parseBookmarksImport,
  resolveAddressInput,
  sanitizeDownloadFilename,
  stepTabHistory,
} from './browserEngine';

test('upgrades public http URLs to https when httpsFirst is enabled', () => {
  const result = resolveAddressInput('http://example.org/docs', DEFAULT_SETTINGS);
  assert.equal(result.url, 'https://example.org/docs');
  assert.equal(result.upgradedFromHttp, true);
  assert.equal(result.certificateError, null);
});

test('keeps localhost as http even with httpsFirst enabled', () => {
  const result = resolveAddressInput('http://localhost:3000/app', DEFAULT_SETTINGS);
  assert.equal(result.url, 'http://localhost:3000/app');
  assert.equal(result.upgradedFromHttp, false);
});

test('routes plain text queries to selected search engine', () => {
  const result = resolveAddressInput('webkitgtk rust bindings', {
    ...DEFAULT_SETTINGS,
    searchEngine: 'brave',
  });
  assert.equal(
    result.url,
    'https://search.brave.com/search?q=webkitgtk+rust+bindings',
  );
});

test('flags simulated expired TLS certificate URLs', () => {
  const result = resolveAddressInput('https://expired.badssl.test', DEFAULT_SETTINGS);
  assert.ok(result.certificateError?.includes('ERR_CERT_DATE_INVALID'));
});

test('matches known tracker domains and subdomains', () => {
  assert.equal(matchesTrackerDomain('https://stats.doubleclick.net/pixel.gif'), true);
  assert.equal(matchesTrackerDomain('https://example.org/article'), false);
});

test('supports back and forward navigation stack', () => {
  const initial = createTab('t1', 'zenit://home', false, DEFAULT_SETTINGS);
  const visited = navigateTab(initial, 'example.org', DEFAULT_SETTINGS);
  assert.equal(visited.url, 'https://example.org/');
  assert.equal(visited.historyIndex, 1);

  const back = stepTabHistory(visited, -1);
  assert.equal(back.url, 'zenit://home');
  assert.equal(back.historyIndex, 0);

  const forward = stepTabHistory(back, 1);
  assert.equal(forward.url, 'https://example.org/');
  assert.equal(forward.historyIndex, 1);
});

test('sanitizes traversal paths and flags executable downloads', () => {
  assert.equal(sanitizeDownloadFilename('../../tmp/setup.AppImage'), 'setup.AppImage');
  const risky = createDownloadEntry('https://example.org/a.exe', '../a.exe', 1024, 'd1');
  assert.equal(risky.filename, 'a.exe');
  assert.equal(risky.riskFlagged, true);

  const safe = createDownloadEntry('https://example.org/spec.pdf', 'spec.pdf', 1024, 'd2');
  assert.equal(safe.riskFlagged, false);
});

test('round-trips bookmarks through Netscape HTML and JSON formats', () => {
  const items = [
    {
      id: 'b1',
      title: 'Rust Docs',
      url: 'https://doc.rust-lang.org/',
      folder: 'Engineering',
      createdAt: 1700000000000,
    },
  ];
  const html = exportBookmarksToNetscapeHtml(items);
  const parsedHtml = parseBookmarksImport(html);
  assert.equal(parsedHtml.length, 1);
  assert.equal(parsedHtml[0].url, 'https://doc.rust-lang.org/');
  assert.equal(parsedHtml[0].title, 'Rust Docs');

  const parsedJson = parseBookmarksImport(JSON.stringify(items));
  assert.equal(parsedJson.length, 1);
  assert.equal(parsedJson[0].folder, 'Engineering');
});
