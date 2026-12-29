import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Pause,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  HistoryEntry,
  SearchEngineId,
  SitePermissionRow,
  TabRecord,
} from '../types';
import {
  SEARCH_ENGINES,
  exportBookmarksToNetscapeHtml,
  getConfiguredUserAgent,
  getRealBrowserUserAgent,
  parseBookmarksImport,
} from '../utils/browserEngine';

export type SidePanelTab = 'bookmarks' | 'history' | 'downloads' | 'security' | 'settings';

interface BrowserSidePanelProps {
  activePanel: SidePanelTab;
  width: number;
  activeTab: TabRecord;
  sitePermissions: SitePermissionRow[];
  onClose: () => void;
  bookmarks: BookmarkItem[];
  onAddBookmark: (title: string, url: string, folder: string) => void;
  onDeleteBookmark: (id: string) => void;
  onImportBookmarks: (items: BookmarkItem[]) => void;
  history: HistoryEntry[];
  onClearHistory: () => void;
  downloads: DownloadEntry[];
  onTriggerSampleDownload: (filename: string, url: string, bytes: number) => void;
  onUpdateDownloadStatus: (id: string, status: DownloadEntry['status']) => void;
  onRemoveDownload: (id: string) => void;
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onClearCache: () => void;
  onClearCookies: () => void;
  onNavigate: (url: string, newTab?: boolean) => void;
  notice: string | null;
}

export function BrowserSidePanel({
  activePanel,
  width,
  activeTab,
  sitePermissions,
  onClose,
  bookmarks,
  onAddBookmark,
  onDeleteBookmark,
  onImportBookmarks,
  history,
  onClearHistory,
  downloads,
  onTriggerSampleDownload,
  onUpdateDownloadStatus,
  onRemoveDownload,
  settings,
  onUpdateSettings,
  onClearCache,
  onClearCookies,
  onNavigate,
  notice,
}: BrowserSidePanelProps) {
  const [bmQuery, setBmQuery] = useState('');
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmFolder, setBmFolder] = useState('General');
  const [historyQuery, setHistoryQuery] = useState('');
  const [newScriptName, setNewScriptName] = useState('');
  const [newScriptMatch, setNewScriptMatch] = useState('https://*/*');
  const [newScriptCode, setNewScriptCode] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredBookmarks = bookmarks.filter(
    (b) =>
      b.title.toLowerCase().includes(bmQuery.toLowerCase()) ||
      b.url.toLowerCase().includes(bmQuery.toLowerCase()) ||
      b.folder.toLowerCase().includes(bmQuery.toLowerCase()),
  );

  const filteredHistory = history.filter(
    (h) =>
      h.title.toLowerCase().includes(historyQuery.toLowerCase()) ||
      h.url.toLowerCase().includes(historyQuery.toLowerCase()),
  );

  const handleExportBookmarks = (format: 'json' | 'html') => {
    const content =
      format === 'json'
        ? JSON.stringify(bookmarks, null, 2)
        : exportBookmarksToNetscapeHtml(bookmarks);
    const mime = format === 'json' ? 'application/json' : 'text/html';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = format === 'json' ? 'zenit-bookmarks.json' : 'zenit-bookmarks.html';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    try {
      const parsed = parseBookmarksImport(text);
      if (parsed.length > 0) {
        onImportBookmarks(parsed);
      }
    } catch {
      // Ignore malformed import file
    }
  };

  const titleMap: Record<SidePanelTab, string> = {
    bookmarks: 'Bookmarks',
    history: 'Browsing History',
    downloads: 'Downloads',
    security: 'Runtime Security Report',
    settings: 'Browser Settings',
  };

  let origin = '';
  try {
    origin = new URL(activeTab.url).origin;
  } catch {
    origin = activeTab.url;
  }
  const matchedPerm = sitePermissions.find((r) => r.origin === origin);
  const actualUa = getRealBrowserUserAgent();
  const configuredNativeUa = getConfiguredUserAgent(settings);
  const isHttps = activeTab.url.startsWith('https://');
  const hostSecureContext =
    typeof window !== 'undefined' ? window.isSecureContext : false;

  return (
    <aside
      aria-label={titleMap[activePanel]}
      style={{ width: `${width}px` }}
      className="fixed inset-y-0 right-0 z-40 md:static md:z-auto max-w-[100vw] shrink-0 h-full border-l border-[#E2E6EC] dark:border-[#222938] bg-white dark:bg-[#111621] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E6EC] dark:border-[#222938]">
        <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
          {titleMap[activePanel]}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close side panel"
          className="p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {notice && (
          <p className="text-[12px] text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF4FF] dark:bg-[#172542] px-3 py-2 rounded-md">
            {notice}
          </p>
        )}

        {activePanel === 'security' && (
          <div className="space-y-4 text-[12px]">
            <p className="text-[#525B6B] dark:text-[#94A3B8] leading-relaxed">
              Reports only verified runtime state. Metrics requiring a native WebView process are marked unverified in web mode.
            </p>

            <dl className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Target URL Scheme</dt>
                <dd className={`font-medium ${isHttps ? 'text-[#16A34A] dark:text-[#4ADE80]' : 'text-[#D97706] dark:text-[#FBBF24]'}`}>
                  {isHttps ? 'HTTPS' : activeTab.url.startsWith('http://') ? 'HTTP (unencrypted)' : 'Internal / Non-HTTP'}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Host HTTP Status (server probe)</dt>
                <dd className="font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                  {activeTab.lastHttpStatus ?? 'Not probed / unreachable'}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Blocked Network Requests</dt>
                <dd className="font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                  {activeTab.blockedRequestsVerified !== null
                    ? `${activeTab.blockedRequestsVerified} verified`
                    : 'Unverified (browser iframe cannot intercept subresources)'}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">JavaScript Execution Policy</dt>
                <dd className="text-[#111827] dark:text-[#F1F5F9]">
                  {settings.javascriptEnabled
                    ? 'iframe sandbox allow-scripts enabled'
                    : 'iframe sandbox omits allow-scripts (JS restricted)'}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Native OS Sandbox Capability</dt>
                <dd className="text-[#D97706] dark:text-[#FBBF24]">
                  Unverified — running in web container (use GTK4/WebKitGTK or Android APK for OS process sandbox)
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Cookie Policy</dt>
                <dd className="text-[#111827] dark:text-[#F1F5F9]">
                  {settings.security.blockThirdPartyCookies
                    ? 'Policy set: block 3rd-party (enforced in native adapters)'
                    : 'Standard'}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">X-Frame-Options Header</dt>
                <dd className="font-mono text-[11px] text-[#111827] dark:text-[#F1F5F9]">
                  {activeTab.xFrameOptions ?? (activeTab.lastHttpStatus !== null ? 'None returned' : 'Not probed')}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">CSP frame-ancestors</dt>
                <dd className="font-mono text-[11px] text-[#111827] dark:text-[#F1F5F9] break-all">
                  {activeTab.cspFrameAncestors ?? (activeTab.lastHttpStatus !== null ? 'None returned' : 'Not probed')}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Host Window isSecureContext</dt>
                <dd className="font-mono text-[#111827] dark:text-[#F1F5F9]">
                  {String(hostSecureContext)}
                </dd>
              </div>
              <div className="py-2.5 space-y-1">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Actual Runtime User-Agent</dt>
                <dd className="font-mono text-[11px] text-[#111827] dark:text-[#F1F5F9] bg-[#F6F7F9] dark:bg-[#0B0E14] p-2 rounded break-all">
                  {actualUa}
                </dd>
              </div>
              <div className="py-2.5 space-y-1">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Configured Native Target UA</dt>
                <dd className="font-mono text-[11px] text-[#525B6B] dark:text-[#94A3B8] bg-[#F6F7F9] dark:bg-[#0B0E14] p-2 rounded break-all">
                  {configuredNativeUa}
                </dd>
              </div>
              <div className="py-2.5 space-y-0.5">
                <dt className="text-[#525B6B] dark:text-[#94A3B8]">Site Permissions ({origin})</dt>
                <dd className="font-mono text-[11px] text-[#111827] dark:text-[#F1F5F9]">
                  {matchedPerm
                    ? `cam:${matchedPerm.camera} · mic:${matchedPerm.microphone} · geo:${matchedPerm.geolocation} · js:${matchedPerm.javascript}`
                    : 'Default policy (prompt / inherit)'}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {activePanel === 'bookmarks' && (
          <>
            <form
              className="space-y-2 pb-4 border-b border-[#E2E6EC] dark:border-[#222938]"
              onSubmit={(e) => {
                e.preventDefault();
                if (!bmUrl.trim()) return;
                onAddBookmark(bmTitle.trim() || bmUrl.trim(), bmUrl.trim(), bmFolder.trim() || 'General');
                setBmTitle('');
                setBmUrl('');
              }}
            >
              <label className="block text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Add Bookmark
              </label>
              <input
                type="text"
                value={bmTitle}
                onChange={(e) => setBmTitle(e.target.value)}
                placeholder="Title"
                aria-label="Bookmark title"
                className="w-full px-3 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bmUrl}
                  onChange={(e) => setBmUrl(e.target.value)}
                  placeholder="https://example.org"
                  aria-label="Bookmark URL"
                  required
                  className="flex-1 min-w-0 px-3 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={bmFolder}
                  onChange={(e) => setBmFolder(e.target.value)}
                  placeholder="Folder"
                  aria-label="Bookmark folder"
                  className="w-24 px-2.5 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Save bookmark
              </button>
            </form>

            <div className="flex items-center gap-2">
              <input
                type="search"
                value={bmQuery}
                onChange={(e) => setBmQuery(e.target.value)}
                placeholder="Search bookmarks..."
                aria-label="Search bookmarks"
                className="flex-1 min-w-0 px-3 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
              <button
                type="button"
                onClick={() => handleExportBookmarks('json')}
                aria-label="Export bookmarks JSON"
                className="px-2.5 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => handleExportBookmarks('html')}
                aria-label="Export bookmarks HTML"
                className="px-2.5 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Import bookmarks file"
                className="p-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#525B6B] dark:text-[#94A3B8]"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.html,.htm"
                className="hidden"
                onChange={(e) => {
                  void handleFileImport(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {filteredBookmarks.length === 0 ? (
              <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8] py-4">
                No matching bookmarks saved yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {filteredBookmarks.map((bm) => (
                  <li key={bm.id} className="py-2.5 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(bm.url, true)}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <div className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] truncate">
                        {bm.title}
                      </div>
                      <div className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] truncate font-mono">
                        {bm.folder} · {bm.url}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id)}
                      aria-label={`Delete bookmark ${bm.title}`}
                      className="p-1 text-[#6B7280] hover:text-[#DC2626] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {activePanel === 'history' && (
          <>
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search history..."
                aria-label="Search browsing history"
                className="flex-1 min-w-0 px-3 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
              <button
                type="button"
                onClick={onClearHistory}
                className="px-2.5 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#DC2626] whitespace-nowrap"
              >
                Clear all
              </button>
            </div>
            <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
              Private tabs are excluded from persistent history.
            </p>
            {filteredHistory.length === 0 ? (
              <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8] py-4">
                No history entries recorded.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {filteredHistory.map((item) => (
                  <li key={item.id} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.url, true)}
                      className="w-full text-left group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] truncate">
                          {item.title}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0 text-[#9CA3AF]" />
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#525B6B] dark:text-[#94A3B8] truncate">
                        {new Date(item.visitedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {item.url}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {activePanel === 'downloads' && (
          <>
            <div className="flex flex-wrap gap-2 pb-3 border-b border-[#E2E6EC] dark:border-[#222938]">
              <button
                type="button"
                onClick={() =>
                  onTriggerSampleDownload(
                    'zenit-architecture-spec.pdf',
                    'https://docs.zenitbrowser.dev/zenit-architecture-spec.pdf',
                    2_450_000,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Queue PDF spec
              </button>
              <button
                type="button"
                onClick={() =>
                  onTriggerSampleDownload(
                    'sample-installer.AppImage',
                    'https://example.org/sample-installer.AppImage',
                    48_200_000,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#D97706] whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Test executable warning
              </button>
            </div>

            {downloads.length === 0 ? (
              <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8] py-4">
                Download queue is empty.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {downloads.map((dl) => {
                  const pct = dl.totalBytes > 0 ? Math.round((dl.receivedBytes / dl.totalBytes) * 100) : 0;
                  return (
                    <li key={dl.id} className="py-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                            {dl.filename}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#525B6B] dark:text-[#94A3B8]">
                            {(dl.totalBytes / 1_000_000).toFixed(2)} MB · {dl.status} · {pct}%
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveDownload(dl.id)}
                          aria-label={`Remove download ${dl.filename}`}
                          className="p-1 text-[#6B7280] hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {dl.riskFlagged && (
                        <p className="text-[11px] text-[#D97706] dark:text-[#FBBF24]">
                          Executable file extension flagged by download validator.
                        </p>
                      )}

                      <div className="h-1.5 w-full rounded bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                        <div className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6]" style={{ width: `${pct}%` }} />
                      </div>

                      {dl.status !== 'completed' && dl.status !== 'cancelled' && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDownloadStatus(dl.id, dl.status === 'paused' ? 'downloading' : 'paused')
                            }
                            className="inline-flex items-center gap-1 text-[#525B6B] dark:text-[#94A3B8]"
                          >
                            {dl.status === 'paused' ? (
                              <>
                                <Play className="w-3 h-3" /> Resume
                              </>
                            ) : (
                              <>
                                <Pause className="w-3 h-3" /> Pause
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateDownloadStatus(dl.id, 'cancelled')}
                            className="text-[#DC2626]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}

        {activePanel === 'settings' && (
          <div className="space-y-5 text-[13px]">
            <div className="space-y-2">
              <label htmlFor="setting-search" className="block text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Search engine
              </label>
              <select
                id="setting-search"
                value={settings.searchEngine}
                onChange={(e) => onUpdateSettings({ searchEngine: e.target.value as SearchEngineId })}
                className="w-full px-3 py-2 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              >
                {Object.entries(SEARCH_ENGINES).map(([id, cfg]) => (
                  <option key={id} value={id}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="setting-home" className="block text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Homepage
              </label>
              <input
                id="setting-home"
                type="text"
                value={settings.homepage}
                onChange={(e) => onUpdateSettings({ homepage: e.target.value })}
                className="w-full px-3 py-1.5 font-mono text-[12px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
              <p className="text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Privacy & Rendering Policies
              </p>
              {[
                {
                  label: 'HTTPS-first upgrade',
                  checked: settings.security.httpsFirst,
                  onChange: (v: boolean) =>
                    onUpdateSettings({ security: { ...settings.security, httpsFirst: v } }),
                },
                {
                  label: 'Block 3rd-party cookies (native policy)',
                  checked: settings.security.blockThirdPartyCookies,
                  onChange: (v: boolean) =>
                    onUpdateSettings({ security: { ...settings.security, blockThirdPartyCookies: v } }),
                },
                {
                  label: 'Allow JavaScript (iframe sandbox)',
                  checked: settings.javascriptEnabled,
                  onChange: (v: boolean) => onUpdateSettings({ javascriptEnabled: v }),
                },
                {
                  label: 'Mobile user agent (native target)',
                  checked: settings.mobileUserAgent,
                  onChange: (v: boolean) => onUpdateSettings({ mobileUserAgent: v }),
                },
                {
                  label: 'Dark theme',
                  checked: settings.darkMode,
                  onChange: (v: boolean) => onUpdateSettings({ darkMode: v }),
                },
              ].map((item) => (
                <label key={item.label} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-[#111827] dark:text-[#F1F5F9]">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
              <label htmlFor="setting-ua" className="block text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Custom User-Agent override (native)
              </label>
              <input
                id="setting-ua"
                type="text"
                value={settings.customUserAgent}
                onChange={(e) => onUpdateSettings({ customUserAgent: e.target.value })}
                placeholder="Blank uses default runtime UA"
                className="w-full px-3 py-1.5 font-mono text-[11px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
              <p className="text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Userscripts ({settings.userscripts.length})
              </p>
              <form
                className="space-y-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newScriptName.trim() || !newScriptCode.trim()) return;
                  onUpdateSettings({
                    userscripts: [
                      ...settings.userscripts,
                      {
                        id: `us-${Date.now()}`,
                        name: newScriptName.trim(),
                        matchPattern: newScriptMatch.trim() || 'https://*/*',
                        code: newScriptCode.trim(),
                        enabled: true,
                      },
                    ],
                  });
                  setNewScriptName('');
                  setNewScriptCode('');
                }}
              >
                <input
                  type="text"
                  value={newScriptName}
                  onChange={(e) => setNewScriptName(e.target.value)}
                  placeholder="Script name"
                  aria-label="New userscript name"
                  className="w-full px-2.5 py-1 text-[12px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={newScriptMatch}
                  onChange={(e) => setNewScriptMatch(e.target.value)}
                  placeholder="https://*/*"
                  aria-label="New userscript match pattern"
                  className="w-full px-2.5 py-1 font-mono text-[11px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={newScriptCode}
                  onChange={(e) => setNewScriptCode(e.target.value)}
                  placeholder="document.body.style.fontSize = '16px';"
                  aria-label="New userscript code"
                  className="w-full px-2.5 py-1 font-mono text-[11px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                />
                <button
                  type="submit"
                  className="px-3 py-1 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
                >
                  Add userscript
                </button>
              </form>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[#E2E6EC] dark:border-[#222938]">
              <button
                type="button"
                onClick={onClearCache}
                className="flex-1 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
              >
                Clear cache
              </button>
              <button
                type="button"
                onClick={onClearCookies}
                className="flex-1 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#DC2626]"
              >
                Clear cookies
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
