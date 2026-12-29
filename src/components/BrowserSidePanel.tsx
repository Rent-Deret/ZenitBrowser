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
} from '../types';
import {
  SEARCH_ENGINES,
  exportBookmarksToNetscapeHtml,
  parseBookmarksImport,
} from '../utils/browserEngine';

export type SidePanelTab = 'bookmarks' | 'history' | 'downloads' | 'settings';

interface BrowserSidePanelProps {
  activePanel: SidePanelTab;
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
      // Ignore malformed import file silently
    }
  };

  const titleMap: Record<SidePanelTab, string> = {
    bookmarks: 'Bookmarks',
    history: 'Browsing History',
    downloads: 'Downloads',
    settings: 'Browser Settings',
  };

  return (
    <aside
      aria-label={titleMap[activePanel]}
      className="w-full sm:w-[360px] shrink-0 h-full border-l border-[#E2E6EC] dark:border-[#222938] bg-white dark:bg-[#111621] flex flex-col overflow-hidden"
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
                className="w-full px-3 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bmUrl}
                  onChange={(e) => setBmUrl(e.target.value)}
                  placeholder="https://example.org"
                  aria-label="Bookmark URL"
                  required
                  className="flex-1 min-w-0 px-3 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <input
                  type="text"
                  value={bmFolder}
                  onChange={(e) => setBmFolder(e.target.value)}
                  placeholder="Folder"
                  aria-label="Bookmark folder"
                  className="w-24 px-2.5 py-1.5 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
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
                className="px-2.5 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] whitespace-nowrap"
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => handleExportBookmarks('html')}
                aria-label="Export bookmarks HTML"
                className="px-2.5 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] whitespace-nowrap"
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Import bookmarks file"
                className="p-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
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
                className="px-2.5 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517] whitespace-nowrap"
              >
                Clear all
              </button>
            </div>
            <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
              Private browsing sessions run ephemerally and are never recorded in history.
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
                        <span className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9] group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] truncate">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#D97706] hover:bg-[#FFFBEB] dark:hover:bg-[#2A2010] whitespace-nowrap"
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
                          Executable file extension flagged by zenit-security. Verify source before opening.
                        </p>
                      )}

                      <div className="h-1.5 w-full rounded bg-[#E5E7EB] dark:bg-[#1F2937] overflow-hidden">
                        <div
                          className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {dl.status !== 'completed' && dl.status !== 'cancelled' && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDownloadStatus(
                                dl.id,
                                dl.status === 'paused' ? 'downloading' : 'paused',
                              )
                            }
                            className="inline-flex items-center gap-1 text-[#525B6B] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]"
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
                Custom homepage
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
                  label: 'HTTPS-first navigation',
                  checked: settings.security.httpsFirst,
                  onChange: (v: boolean) =>
                    onUpdateSettings({ security: { ...settings.security, httpsFirst: v } }),
                },
                {
                  label: 'Tracker blocking',
                  checked: settings.security.blockTrackers,
                  onChange: (v: boolean) =>
                    onUpdateSettings({ security: { ...settings.security, blockTrackers: v } }),
                },
                {
                  label: 'Ad blocking',
                  checked: settings.security.blockAds,
                  onChange: (v: boolean) =>
                    onUpdateSettings({ security: { ...settings.security, blockAds: v } }),
                },
                {
                  label: 'Enable JavaScript globally',
                  checked: settings.javascriptEnabled,
                  onChange: (v: boolean) => onUpdateSettings({ javascriptEnabled: v }),
                },
                {
                  label: 'Mobile user agent mode',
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
                Custom User-Agent override
              </label>
              <input
                id="setting-ua"
                type="text"
                value={settings.customUserAgent}
                onChange={(e) => onUpdateSettings({ customUserAgent: e.target.value })}
                placeholder="Leave blank for default Zenit UA"
                className="w-full px-3 py-1.5 font-mono text-[11px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
              <label htmlFor="setting-css" className="block text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Custom CSS injection
              </label>
              <textarea
                id="setting-css"
                rows={3}
                value={settings.customCss}
                onChange={(e) => onUpdateSettings({ customCss: e.target.value })}
                placeholder="body { line-height: 1.7; }"
                className="w-full px-3 py-2 font-mono text-[11px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
              <p className="text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                Userscripts ({settings.userscripts.length})
              </p>
              <ul className="space-y-2">
                {settings.userscripts.map((script) => (
                  <li key={script.id} className="flex items-start justify-between gap-2 text-[12px]">
                    <label className="flex items-start gap-2 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={script.enabled}
                        onChange={(e) =>
                          onUpdateSettings({
                            userscripts: settings.userscripts.map((s) =>
                              s.id === script.id ? { ...s, enabled: e.target.checked } : s,
                            ),
                          })
                        }
                        className="mt-0.5 h-3.5 w-3.5 accent-[#1D4ED8]"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium text-[#111827] dark:text-[#F1F5F9]">
                          {script.name}
                        </span>
                        <span className="block font-mono text-[11px] text-[#525B6B] dark:text-[#94A3B8] truncate">
                          {script.matchPattern}
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          userscripts: settings.userscripts.filter((s) => s.id !== script.id),
                        })
                      }
                      aria-label={`Delete userscript ${script.name}`}
                      className="text-[#6B7280] hover:text-[#DC2626] p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="space-y-1.5 pt-2"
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
                  placeholder="New script name"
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
                  placeholder="console.log('ready');"
                  aria-label="New userscript code"
                  className="w-full px-2.5 py-1 font-mono text-[11px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                />
                <button
                  type="submit"
                  className="px-3 py-1 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
                >
                  Add userscript
                </button>
              </form>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-[#E2E6EC] dark:border-[#222938]">
              <button
                type="button"
                onClick={onClearCache}
                className="flex-1 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] whitespace-nowrap"
              >
                Clear cache
              </button>
              <button
                type="button"
                onClick={onClearCookies}
                className="flex-1 px-3 py-1.5 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517] whitespace-nowrap"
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
