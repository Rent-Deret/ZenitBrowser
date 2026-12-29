import type {
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  SearchEngineId,
  SecurityPolicy,
  TabRecord,
} from '../types';
import { createDefaultMenuState } from '../menu/menuRegistry';

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { label: string; baseUrl: string; queryParam: string }
> = {
  startpage: { label: 'Startpage', baseUrl: 'https://www.startpage.com/do/search', queryParam: 'q' },
  google: { label: 'Google', baseUrl: 'https://www.google.com/search', queryParam: 'q' },
  duckduckgo: { label: 'DuckDuckGo', baseUrl: 'https://duckduckgo.com/', queryParam: 'q' },
  brave: { label: 'Brave Search', baseUrl: 'https://search.brave.com/search', queryParam: 'q' },
  ecosia: { label: 'Ecosia', baseUrl: 'https://www.ecosia.org/search', queryParam: 'q' },
};

export const DESKTOP_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) ZenitBrowser/0.2';
export const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) ZenitBrowser/0.2';

export const DEFAULT_TRACKER_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'google-analytics.com',
  'connect.facebook.net',
  'scorecardresearch.com',
  'hotjar.com',
  'ads-twitter.com',
];

const HIGH_RISK_EXTENSIONS = [
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.ps1',
  '.sh',
  '.appimage',
  '.dmg',
  '.pkg',
  '.apk',
  '.scr',
];

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  httpsFirst: true,
  blockTrackers: true,
  blockAds: true,
  blockThirdPartyCookies: true,
  enforceSandbox: true,
  warnExecutableDownloads: true,
};

export const DEFAULT_SETTINGS: BrowserSettings = {
  homepage: 'https://www.startpage.com/',
  searchEngine: 'startpage',
  darkMode: true,
  mobileUserAgent: false,
  customUserAgent: '',
  javascriptEnabled: true,
  showImages: true,
  zoomPercent: 100,
  customCss: '',
  blockedBypassOrigins: [],
  customAdBlockRules: [],
  menuState: createDefaultMenuState(),
  security: DEFAULT_SECURITY_POLICY,
  userscripts: [],
};

export interface NavigationResolution {
  url: string;
  upgradedFromHttp: boolean;
}

export function buildSearchUrl(query: string, engine: SearchEngineId): string {
  const cfg = SEARCH_ENGINES[engine];
  const url = new URL(cfg.baseUrl);
  url.searchParams.set(cfg.queryParam, query.trim());
  return url.toString();
}

export function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]';
}

export function matchesTrackerDomain(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    return DEFAULT_TRACKER_DOMAINS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

export function resolveAddressInput(
  rawInput: string,
  settings: BrowserSettings,
): NavigationResolution {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      url: settings.homepage || 'https://www.startpage.com/',
      upgradedFromHttp: false,
    };
  }

  if (trimmed.startsWith('zenit://') || trimmed === 'about:blank') {
    return {
      url: trimmed,
      upgradedFromHttp: false,
    };
  }

  let candidate: URL | null = null;
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
    try {
      candidate = new URL(trimmed);
    } catch {
      candidate = null;
    }
  } else if (trimmed.includes('.') && !trimmed.includes(' ')) {
    try {
      candidate = new URL(`http://${trimmed}`);
    } catch {
      candidate = null;
    }
  }

  if (!candidate) {
    return {
      url: buildSearchUrl(trimmed, settings.searchEngine),
      upgradedFromHttp: false,
    };
  }

  if (candidate.protocol !== 'http:' && candidate.protocol !== 'https:') {
    return {
      url: buildSearchUrl(trimmed, settings.searchEngine),
      upgradedFromHttp: false,
    };
  }

  let upgradedFromHttp = false;
  if (
    settings.security.httpsFirst &&
    candidate.protocol === 'http:' &&
    !isLoopbackHost(candidate.hostname)
  ) {
    candidate.protocol = 'https:';
    upgradedFromHttp = true;
  }

  return {
    url: candidate.toString(),
    upgradedFromHttp,
  };
}

/**
 * Formats a clean, compact URL for display in the unfocused address bar
 * (keeps host visible and truncates long paths/queries cleanly).
 */
export function formatTruncatedUrl(rawUrl: string, maxLen = 52): string {
  if (!rawUrl || rawUrl.startsWith('zenit://') || rawUrl === 'about:blank') {
    return rawUrl;
  }
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '');
    const rest = `${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`;
    const compact = `${host}${rest}`;
    if (compact.length <= maxLen) return compact;
    return `${compact.slice(0, maxLen - 1)}…`;
  } catch {
    return rawUrl.length > maxLen ? `${rawUrl.slice(0, maxLen - 1)}…` : rawUrl;
  }
}

export function derivePageTitle(url: string): string {
  const map: Record<string, string> = {
    'zenit://home': 'New Tab',
    'about:blank': 'Blank Page',
  };
  if (map[url]) return map[url];
  try {
    const parsed = new URL(url);
    const query = parsed.searchParams.get('q');
    if (query) return `${query} — Search`;
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function sanitizeDownloadFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? 'download.bin';
  const cleaned = base.replace(/[\0:*?"<>|]/g, '').trim();
  return cleaned || 'download.bin';
}

export function isHighRiskDownload(filename: string): boolean {
  const lower = filename.toLowerCase();
  return HIGH_RISK_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function createDownloadEntry(
  url: string,
  rawFilename: string,
  totalBytes: number,
  id: string,
  createdAt = Date.now(),
): DownloadEntry {
  const filename = sanitizeDownloadFilename(rawFilename);
  return {
    id,
    filename,
    url,
    totalBytes,
    receivedBytes: 0,
    status: 'queued',
    riskFlagged: isHighRiskDownload(filename),
    createdAt,
  };
}

export function exportBookmarksToNetscapeHtml(bookmarks: BookmarkItem[]): string {
  const lines = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>ZenitBrowser Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
    '<DL><p>',
  ];
  for (const bm of bookmarks) {
    const safeTitle = bm.title.replace(/[<>]/g, '');
    const safeUrl = bm.url.replace(/"/g, '&quot;');
    const addDate = Math.floor(bm.createdAt / 1000);
    lines.push(`  <DT><A HREF="${safeUrl}" ADD_DATE="${addDate}">${safeTitle}</A>`);
  }
  lines.push('</DL><p>');
  return lines.join('\n');
}

export function parseBookmarksImport(raw: string): BookmarkItem[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Partial<BookmarkItem> =>
          typeof item === 'object' && item !== null && typeof (item as BookmarkItem).url === 'string',
      )
      .map((item, idx) => ({
        id: item.id || `import-${Date.now()}-${idx}`,
        title: (item.title && String(item.title).trim()) || derivePageTitle(String(item.url)),
        url: String(item.url),
        folder: (item.folder && String(item.folder).trim()) || 'Imported',
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      }));
  }

  const results: BookmarkItem[] = [];
  const regex = /<A\s+[^>]*HREF="([^"]+)"[^>]*>([^<]+)<\/A>/gi;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = regex.exec(trimmed)) !== null) {
    results.push({
      id: `html-import-${Date.now()}-${index++}`,
      url: match[1].replace(/&quot;/g, '"'),
      title: match[2].trim(),
      folder: 'Imported',
      createdAt: Date.now(),
    });
  }
  return results;
}

export function createTab(
  id: string,
  url: string,
  privateMode: boolean,
  settings: BrowserSettings,
  createdAt = Date.now(),
): TabRecord {
  const resolved = resolveAddressInput(url, settings);
  const isInternal = resolved.url.startsWith('zenit://') || resolved.url === 'about:blank';
  return {
    id,
    title: derivePageTitle(resolved.url),
    url: resolved.url,
    historyStack: [resolved.url],
    historyIndex: 0,
    privateMode,
    upgradedFromHttp: resolved.upgradedFromHttp,
    lifecycle: isInternal ? 'idle' : 'loading',
    loadProgress: isInternal ? 0 : 15,
    lastHttpStatus: null,
    frameBlockedReason: null,
    xFrameOptions: null,
    cspFrameAncestors: null,
    blockedRequestsVerified: null,
    lastActiveAt: createdAt,
    createdAt,
  };
}

export function navigateTab(
  tab: TabRecord,
  rawUrl: string,
  settings: BrowserSettings,
): TabRecord {
  const resolved = resolveAddressInput(rawUrl, settings);
  const isInternal = resolved.url.startsWith('zenit://') || resolved.url === 'about:blank';
  const nextStack = [...tab.historyStack.slice(0, tab.historyIndex + 1), resolved.url];
  return {
    ...tab,
    url: resolved.url,
    title: derivePageTitle(resolved.url),
    historyStack: nextStack,
    historyIndex: nextStack.length - 1,
    upgradedFromHttp: resolved.upgradedFromHttp,
    lifecycle: isInternal ? 'idle' : 'loading',
    loadProgress: isInternal ? 0 : 20,
    lastHttpStatus: null,
    frameBlockedReason: null,
    xFrameOptions: null,
    cspFrameAncestors: null,
    blockedRequestsVerified: null,
    lastActiveAt: Date.now(),
  };
}

export function stepTabHistory(tab: TabRecord, delta: -1 | 1): TabRecord {
  const targetIndex = tab.historyIndex + delta;
  if (targetIndex < 0 || targetIndex >= tab.historyStack.length) {
    return tab;
  }
  const url = tab.historyStack[targetIndex];
  const isInternal = url.startsWith('zenit://') || url === 'about:blank';
  return {
    ...tab,
    url,
    title: derivePageTitle(url),
    historyIndex: targetIndex,
    lifecycle: isInternal ? 'idle' : 'loading',
    loadProgress: isInternal ? 0 : 20,
    lastHttpStatus: null,
    frameBlockedReason: null,
    lastActiveAt: Date.now(),
  };
}

/**
 * Returns only non-private tabs eligible for persistent session restore.
 */
export function filterPersistableTabs(tabs: TabRecord[]): TabRecord[] {
  return tabs
    .filter((t) => !t.privateMode)
    .map((t) => ({
      ...t,
      lifecycle: 'idle',
      loadProgress: 0,
    }));
}

export function getRealBrowserUserAgent(): string {
  if (typeof navigator !== 'undefined' && navigator.userAgent) {
    return navigator.userAgent;
  }
  return 'Unavailable (non-browser runtime)';
}

export function getConfiguredUserAgent(settings: BrowserSettings): string {
  if (settings.customUserAgent.trim()) return settings.customUserAgent.trim();
  return settings.mobileUserAgent ? MOBILE_UA : DESKTOP_UA;
}

export function extractOrigin(rawUrl: string): string {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return rawUrl;
  }
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countTextOccurrences(haystack: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const text = haystack.toLowerCase();
  let count = 0;
  let pos = 0;
  while ((pos = text.indexOf(q, pos)) !== -1) {
    count += 1;
    pos += q.length;
  }
  return count;
}
