import type {
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  SearchEngineId,
  SecurityPolicy,
  TabRecord,
} from '../types';

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { label: string; baseUrl: string; queryParam: string }
> = {
  duckduckgo: { label: 'DuckDuckGo', baseUrl: 'https://duckduckgo.com/', queryParam: 'q' },
  startpage: { label: 'Startpage', baseUrl: 'https://www.startpage.com/do/search', queryParam: 'q' },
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
  homepage: 'zenit://home',
  searchEngine: 'duckduckgo',
  darkMode: false,
  mobileUserAgent: false,
  customUserAgent: '',
  javascriptEnabled: true,
  customCss: '',
  security: DEFAULT_SECURITY_POLICY,
  userscripts: [
    {
      id: 'us-reader-focus',
      name: 'Compact article reading width',
      matchPattern: 'https://*.wikipedia.org/*',
      code: 'document.documentElement.style.setProperty("--reading-max", "72ch");',
      enabled: true,
    },
    {
      id: 'us-reduce-autoplay',
      name: 'Pause muted background videos',
      matchPattern: 'https://*/*',
      code: 'document.querySelectorAll("video[autoplay]").forEach(v => v.pause());',
      enabled: false,
    },
  ],
};

export interface NavigationResolution {
  url: string;
  upgradedFromHttp: boolean;
  certificateError: string | null;
  blockedTrackers: number;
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

export function estimateBlockedTrackers(url: string, policy: SecurityPolicy): number {
  if (!policy.blockTrackers && !policy.blockAds) return 0;
  if (url.startsWith('zenit://') || url === 'about:blank') return 0;
  if (matchesTrackerDomain(url)) return 1;
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('badssl')) return 0;
    if (host.includes('news') || host.includes('wiki') || host.includes('docs')) {
      return policy.blockTrackers && policy.blockAds ? 4 : 2;
    }
    return policy.blockTrackers && policy.blockAds ? 2 : 1;
  } catch {
    return 0;
  }
}

export function resolveAddressInput(
  rawInput: string,
  settings: BrowserSettings,
): NavigationResolution {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      url: settings.homepage || 'zenit://home',
      upgradedFromHttp: false,
      certificateError: null,
      blockedTrackers: 0,
    };
  }

  if (trimmed.startsWith('zenit://') || trimmed === 'about:blank') {
    return {
      url: trimmed,
      upgradedFromHttp: false,
      certificateError: null,
      blockedTrackers: 0,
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
    const searchUrl = buildSearchUrl(trimmed, settings.searchEngine);
    return {
      url: searchUrl,
      upgradedFromHttp: false,
      certificateError: null,
      blockedTrackers: estimateBlockedTrackers(searchUrl, settings.security),
    };
  }

  if (candidate.protocol !== 'http:' && candidate.protocol !== 'https:') {
    return {
      url: buildSearchUrl(trimmed, settings.searchEngine),
      upgradedFromHttp: false,
      certificateError: null,
      blockedTrackers: 0,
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

  const finalUrl = candidate.toString();
  const certError =
    candidate.hostname.toLowerCase().includes('expired.badssl') ||
    candidate.hostname.toLowerCase().includes('self-signed.badssl')
      ? 'NET::ERR_CERT_DATE_INVALID — The server TLS certificate has expired or is untrusted.'
      : null;

  return {
    url: finalUrl,
    upgradedFromHttp,
    certificateError: certError,
    blockedTrackers: certError ? 0 : estimateBlockedTrackers(finalUrl, settings.security),
  };
}

export function derivePageTitle(url: string): string {
  const map: Record<string, string> = {
    'zenit://home': 'New Tab',
    'zenit://docs': 'Architecture Overview',
    'zenit://security': 'Privacy & Security Summary',
    'zenit://bookmarks': 'Bookmarks Manager',
    'zenit://downloads': 'Downloads',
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
  return {
    id,
    title: derivePageTitle(resolved.url),
    url: resolved.url,
    historyStack: [resolved.url],
    historyIndex: 0,
    privateMode,
    upgradedFromHttp: resolved.upgradedFromHttp,
    blockedCount: resolved.blockedTrackers,
    certificateError: resolved.certificateError,
    createdAt,
  };
}

export function navigateTab(
  tab: TabRecord,
  rawUrl: string,
  settings: BrowserSettings,
): TabRecord {
  const resolved = resolveAddressInput(rawUrl, settings);
  const nextStack = [...tab.historyStack.slice(0, tab.historyIndex + 1), resolved.url];
  return {
    ...tab,
    url: resolved.url,
    title: derivePageTitle(resolved.url),
    historyStack: nextStack,
    historyIndex: nextStack.length - 1,
    upgradedFromHttp: resolved.upgradedFromHttp,
    blockedCount: resolved.blockedTrackers,
    certificateError: resolved.certificateError,
  };
}

export function stepTabHistory(tab: TabRecord, delta: -1 | 1): TabRecord {
  const targetIndex = tab.historyIndex + delta;
  if (targetIndex < 0 || targetIndex >= tab.historyStack.length) {
    return tab;
  }
  const url = tab.historyStack[targetIndex];
  return {
    ...tab,
    url,
    title: derivePageTitle(url),
    historyIndex: targetIndex,
    certificateError: url.includes('badssl')
      ? 'NET::ERR_CERT_DATE_INVALID — The server TLS certificate has expired or is untrusted.'
      : null,
  };
}

export function getActiveUserAgent(settings: BrowserSettings): string {
  if (settings.customUserAgent.trim()) return settings.customUserAgent.trim();
  return settings.mobileUserAgent ? MOBILE_UA : DESKTOP_UA;
}
