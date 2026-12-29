import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SETTINGS,
  countTextOccurrences,
  createDownloadEntry,
  createTab,
  exportBookmarksToNetscapeHtml,
  extractOrigin,
  filterPersistableTabs,
  formatTruncatedUrl,
  matchesTrackerDomain,
  navigateTab,
  parseBookmarksImport,
  resolveAddressInput,
  sanitizeDownloadFilename,
  stepTabHistory,
  stripHtmlToText,
} from './browserEngine';

test('upgrades public http URLs to https when httpsFirst is enabled', () => {
  const result = resolveAddressInput('http://example.org/docs', DEFAULT_SETTINGS);
  assert.equal(result.url, 'https://example.org/docs');
  assert.equal(result.upgradedFromHttp, true);
});

test('keeps localhost as http even with httpsFirst enabled', () => {
  const result = resolveAddressInput('http://localhost:3000/app', DEFAULT_SETTINGS);
  assert.equal(result.url, 'http://localhost:3000/app');
  assert.equal(result.upgradedFromHttp, false);
});

test('routes plain text queries to Startpage by default', () => {
  const result = resolveAddressInput('zenit browser', DEFAULT_SETTINGS);
  assert.equal(result.url, 'https://www.startpage.com/do/search?q=zenit+browser');
});

test('routes plain text queries to Google and Brave search engines', () => {
  const google = resolveAddressInput('webkitgtk rust', {
    ...DEFAULT_SETTINGS,
    searchEngine: 'google',
  });
  assert.equal(google.url, 'https://www.google.com/search?q=webkitgtk+rust');

  const brave = resolveAddressInput('webkitgtk rust bindings', {
    ...DEFAULT_SETTINGS,
    searchEngine: 'brave',
  });
  assert.equal(
    brave.url,
    'https://search.brave.com/search?q=webkitgtk+rust+bindings',
  );
});

test('does not invent simulated blocked request counts on new or navigated tabs', () => {
  const tab = createTab('t1', 'https://www.startpage.com/', false, DEFAULT_SETTINGS);
  assert.equal(tab.blockedRequestsVerified, null);
  const visited = navigateTab(tab, 'https://example.org/', DEFAULT_SETTINGS);
  assert.equal(visited.blockedRequestsVerified, null);
});

test('formats truncated URLs cleanly for unfocused address bar', () => {
  assert.equal(
    formatTruncatedUrl('https://www.startpage.com/', 40),
    'startpage.com',
  );
  const longUrl =
    'https://docs.gtk.org/gtk4/class.ApplicationWindow.html?section=methods&expanded=true';
  const truncated = formatTruncatedUrl(longUrl, 36);
  assert.equal(truncated.length, 36);
  assert.ok(truncated.endsWith('…'));
  assert.equal(formatTruncatedUrl('zenit://home', 36), 'zenit://home');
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

test('excludes private tabs from persistent session restore', () => {
  const normal = createTab('t-norm', 'https://www.startpage.com/', false, DEFAULT_SETTINGS);
  const priv = createTab('t-priv', 'https://example.org/', true, DEFAULT_SETTINGS);
  const persisted = filterPersistableTabs([normal, priv]);
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].id, 't-norm');
  assert.equal(persisted[0].lifecycle, 'idle');
  assert.equal(persisted[0].loadProgress, 0);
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

test('extracts origin, strips HTML to text, and counts matches cleanly', () => {
  assert.equal(extractOrigin('https://docs.gtk.org/gtk4/index.html'), 'https://docs.gtk.org');
  const plain = stripHtmlToText(
    '<html><style>body{color:red}</style><script>alert(1)</script><body><h1>Zenit Browser</h1><p>Zenit fast</p></body></html>',
  );
  assert.equal(plain, 'Zenit Browser Zenit fast');
  assert.equal(countTextOccurrences(plain, 'zenit'), 2);
  assert.equal(countTextOccurrences(plain, 'chromium'), 0);
});
