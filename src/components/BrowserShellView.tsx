import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Download,
  EyeOff,
  Globe,
  Lock,
  Monitor,
  Plus,
  RotateCcw,
  RotateCw,
  Settings,
  ShieldAlert,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  HistoryEntry,
  TabRecord,
} from '../types';
import { SEARCH_ENGINES, getActiveUserAgent } from '../utils/browserEngine';
import { BrowserSidePanel, type SidePanelTab } from './BrowserSidePanel';

interface BrowserShellViewProps {
  tabs: TabRecord[];
  activeTabId: string;
  closedTabsCount: number;
  onSelectTab: (id: string) => void;
  onNewTab: (url?: string, privateMode?: boolean) => void;
  onCloseTab: (id: string) => void;
  onRestoreClosedTab: () => void;
  onNavigateTab: (url: string) => void;
  onHistoryStep: (delta: -1 | 1) => void;
  bookmarks: BookmarkItem[];
  onToggleBookmark: (title: string, url: string) => void;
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
  onOpenSection: (section: 'runtime' | 'architecture' | 'repository' | 'security') => void;
  notice: string | null;
  focusAddressSignal: number;
}

export function BrowserShellView({
  tabs,
  activeTabId,
  closedTabsCount,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onRestoreClosedTab,
  onNavigateTab,
  onHistoryStep,
  bookmarks,
  onToggleBookmark,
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
  onOpenSection,
  notice,
  focusAddressSignal,
}: BrowserShellViewProps) {
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const [addressDraft, setAddressDraft] = useState(activeTab?.url ?? 'zenit://home');
  const [sidePanel, setSidePanel] = useState<SidePanelTab | null>(null);
  const [homeQuery, setHomeQuery] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const addressRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeTab) {
      setAddressDraft(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url]);

  useEffect(() => {
    if (focusAddressSignal > 0) {
      addressRef.current?.focus();
      addressRef.current?.select();
    }
  }, [focusAddressSignal]);

  if (!activeTab) return null;

  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.historyStack.length - 1;
  const activeUa = getActiveUserAgent(settings);
  const isSecure =
    activeTab.url.startsWith('https://') || activeTab.url.startsWith('zenit://');

  const togglePanel = (panel: SidePanelTab) => {
    setSidePanel((prev) => (prev === panel ? null : panel));
  };

  return (
    <div className="flex flex-col h-[calc(100vh-48px)] lg:h-screen bg-[#F6F7F9] dark:bg-[#0B0E14]">
      {/* Tab Strip */}
      <div className="flex items-center gap-1 px-2.5 sm:px-3 pt-1.5 sm:pt-2 bg-[#ECEFF3] dark:bg-[#0E131D] border-b border-[#E2E6EC] dark:border-[#222938] overflow-x-auto">
        <div role="tablist" aria-label="Browser tabs" className="flex items-center gap-1 min-w-0 flex-1">
          {tabs.map((tab) => {
            const selected = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                className={`group flex items-center gap-2 max-w-[220px] min-w-[120px] px-3 py-2 rounded-t-md border border-b-0 text-[12px] transition-colors ${
                  selected
                    ? 'bg-white dark:bg-[#111621] border-[#E2E6EC] dark:border-[#222938] text-[#111827] dark:text-[#F1F5F9] font-medium'
                    : 'bg-transparent border-transparent text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#161D2B]'
                }`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSelectTab(tab.id)}
                  className="flex items-center gap-1.5 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
                >
                  {tab.privateMode ? (
                    <EyeOff className="w-3.5 h-3.5 shrink-0 text-[#6D28D9] dark:text-[#A78BFA]" />
                  ) : (
                    <Globe className="w-3.5 h-3.5 shrink-0 text-[#6B7280] dark:text-[#94A3B8]" />
                  )}
                  <span className="truncate">{tab.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCloseTab(tab.id)}
                  aria-label={`Close tab ${tab.title}`}
                  className="p-0.5 rounded hover:bg-[#E5E7EB] dark:hover:bg-[#222938] text-[#6B7280] dark:text-[#94A3B8] shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1 pb-1 shrink-0">
          <button
            type="button"
            onClick={() => onNewTab(settings.homepage, false)}
            aria-label="New tab"
            className="p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#1B2230]"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNewTab('zenit://home', true)}
            aria-label="New private tab"
            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#1B2230] whitespace-nowrap shrink-0"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Private</span>
          </button>
          {closedTabsCount > 0 && (
            <button
              type="button"
              onClick={onRestoreClosedTab}
              aria-label="Restore closed tab"
              className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#1B2230] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restore</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation & Omnibox Toolbar */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 py-2 bg-white dark:bg-[#111621] border-b border-[#E2E6EC] dark:border-[#222938]">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => onHistoryStep(-1)}
            aria-label="Go back"
            className="p-2 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] disabled:opacity-35 disabled:pointer-events-none"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => onHistoryStep(1)}
            aria-label="Go forward"
            className="p-2 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] disabled:opacity-35 disabled:pointer-events-none"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            aria-label="Reload page"
            className="p-2 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigateTab(addressDraft);
          }}
          className="flex items-center gap-2 flex-1 min-w-[200px] px-3 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F6F7F9] dark:bg-[#0B0E14] focus-within:ring-2 focus-within:ring-[#1D4ED8]"
        >
          {activeTab.certificateError ? (
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
          ) : (
            <Lock
              className={`w-3.5 h-3.5 shrink-0 ${
                isSecure ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            />
          )}
          <input
            ref={addressRef}
            type="text"
            value={addressDraft}
            onChange={(e) => setAddressDraft(e.target.value)}
            aria-label="Address bar"
            placeholder={`Search with ${SEARCH_ENGINES[settings.searchEngine].label} or enter URL`}
            className="w-full min-w-0 bg-transparent text-[13px] font-mono text-[#111827] dark:text-[#F1F5F9] placeholder:font-sans placeholder:text-[#6B7280] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onToggleBookmark(activeTab.title, activeTab.url)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
            className="p-1 rounded text-[#6B7280] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] shrink-0"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isBookmarked ? 'fill-[#1D4ED8] text-[#1D4ED8] dark:fill-[#60A5FA] dark:text-[#60A5FA]' : ''
              }`}
            />
          </button>
        </form>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onUpdateSettings({ mobileUserAgent: !settings.mobileUserAgent })}
            aria-label={
              settings.mobileUserAgent ? 'Switch to desktop user agent' : 'Switch to mobile user agent'
            }
            className="p-2 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
          >
            {settings.mobileUserAgent ? (
              <Smartphone className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            ) : (
              <Monitor className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => togglePanel('bookmarks')}
            aria-label="Toggle bookmarks panel"
            className={`p-2 rounded-md transition-colors ${
              sidePanel === 'bookmarks'
                ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]'
            }`}
          >
            <Bookmark className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => togglePanel('history')}
            aria-label="Toggle history panel"
            className={`p-2 rounded-md transition-colors ${
              sidePanel === 'history'
                ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]'
            }`}
          >
            <Clock className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => togglePanel('downloads')}
            aria-label="Toggle downloads panel"
            className={`p-2 rounded-md transition-colors ${
              sidePanel === 'downloads'
                ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]'
            }`}
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => togglePanel('settings')}
            aria-label="Toggle settings panel"
            className={`p-2 rounded-md transition-colors ${
              sidePanel === 'settings'
                ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Browser Viewport + Optional Side Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div
          key={`${activeTab.id}-${reloadTick}`}
          className="flex-1 overflow-y-auto flex justify-center p-6 sm:p-10"
        >
          <div
            className={`w-full ${
              settings.mobileUserAgent ? 'max-w-[430px]' : 'max-w-[920px]'
            } transition-all`}
          >
            {activeTab.privateMode && (
              <div className="mb-6 px-4 py-2.5 rounded-md border border-[#DDD6FE] dark:border-[#4C1D95] bg-[#F5F3FF] dark:bg-[#1E1633] text-[12px] text-[#5B21B6] dark:text-[#DDD6FE]">
                Private session active · Ephemeral storage context · History and closed-tab recovery disabled.
              </div>
            )}

            {activeTab.certificateError ? (
              <div className="bg-white dark:bg-[#111621] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg p-8 space-y-4">
                <div className="flex items-center gap-3 text-[#DC2626] dark:text-[#F87171]">
                  <ShieldAlert className="w-6 h-6 shrink-0" />
                  <h1 className="text-[20px] font-semibold">Your connection is not private</h1>
                </div>
                <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8] leading-relaxed">
                  ZenitBrowser blocked navigation to <span className="font-mono text-[#111827] dark:text-[#F1F5F9]">{activeTab.url}</span> because the TLS certificate could not be verified.
                </p>
                <p className="font-mono text-[12px] text-[#DC2626] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#2A1517] px-3 py-2 rounded-md">
                  {activeTab.certificateError}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab(settings.homepage)}
                    className="px-4 py-2 text-[13px] font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors"
                  >
                    Return to safety
                  </button>
                </div>
              </div>
            ) : activeTab.url === 'zenit://home' ? (
              <div className="space-y-10 py-6">
                <header className="space-y-3">
                  <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-tight leading-tight text-[#111827] dark:text-[#F1F5F9] max-w-2xl [text-wrap:balance]">
                    One Browser Shell. Zero Bundled Rendering Engines.
                  </h1>
                  <p className="text-[15px] text-[#525B6B] dark:text-[#94A3B8] leading-relaxed max-w-[65ch]">
                    ZenitBrowser delegates rendering to the operating system through a versioned Vendor Abstraction Layer while keeping tabs, history, bookmarks, downloads, and security policies in shared Rust core logic.
                  </p>
                </header>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!homeQuery.trim()) return;
                    onNavigateTab(homeQuery);
                    setHomeQuery('');
                  }}
                  className="flex flex-col sm:flex-row gap-2 max-w-[640px]"
                >
                  <input
                    type="text"
                    value={homeQuery}
                    onChange={(e) => setHomeQuery(e.target.value)}
                    placeholder={`Search with ${SEARCH_ENGINES[settings.searchEngine].label} or enter a URL`}
                    aria-label="New tab search or URL"
                    className="flex-1 px-4 py-2.5 text-[14px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-white dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-[13px] font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                  >
                    Navigate
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
                  {[
                    {
                      title: 'Runtime Detector',
                      desc: 'Inspect live host libraries and missing packages.',
                      action: () => onOpenSection('runtime'),
                    },
                    {
                      title: 'Vendor API v1.0',
                      desc: 'Explore the 5-layer architecture and matrix.',
                      action: () => onOpenSection('architecture'),
                    },
                    {
                      title: 'Rust Workspace',
                      desc: 'Browse Cargo crates, adapters, and docs.',
                      action: () => onOpenSection('repository'),
                    },
                    {
                      title: 'Test TLS Warning',
                      desc: 'Preview certificate error handling flow.',
                      action: () => onNavigateTab('https://expired.badssl.test'),
                    },
                  ].map((card) => (
                    <button
                      key={card.title}
                      type="button"
                      onClick={card.action}
                      className="flex flex-col justify-start text-left p-4 rounded-lg border border-[#E2E6EC] dark:border-[#222938] bg-white dark:bg-[#111621] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors space-y-1.5"
                    >
                      <div className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        {card.title}
                      </div>
                      <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8] leading-relaxed">
                        {card.desc}
                      </p>
                    </button>
                  ))}
                </div>

                {bookmarks.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="text-[13px] font-semibold text-[#525B6B] dark:text-[#94A3B8]">
                      Pinned Bookmarks
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {bookmarks.slice(0, 6).map((bm) => (
                        <button
                          key={bm.id}
                          type="button"
                          onClick={() => onNavigateTab(bm.url)}
                          className="text-left px-3.5 py-2.5 rounded-md border border-[#E2E6EC] dark:border-[#222938] bg-white dark:bg-[#111621] hover:border-[#CBD5E1] dark:hover:border-[#334155] transition-colors"
                        >
                          <div className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                            {bm.title}
                          </div>
                          <div className="text-[11px] font-mono text-[#525B6B] dark:text-[#94A3B8] truncate">
                            {bm.folder} · {bm.url.replace(/^https?:\/\//, '')}
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg p-6 sm:p-8 space-y-6">
                <div className="space-y-1.5 pb-4 border-b border-[#E2E6EC] dark:border-[#222938]">
                  <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
                    Web Shell Preview · Native WebView binding runs inside Linux GTK4/WebKitGTK host
                  </p>
                  <h1 className="text-[22px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    {activeTab.title}
                  </h1>
                  <p className="font-mono text-[12px] text-[#1D4ED8] dark:text-[#60A5FA] break-all">
                    {activeTab.url}
                  </p>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                  <div className="space-y-0.5">
                    <dt className="text-[#525B6B] dark:text-[#94A3B8] text-[12px]">HTTPS-first upgrade</dt>
                    <dd className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {activeTab.upgradedFromHttp ? 'Upgraded from HTTP to HTTPS' : 'Not required'}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[#525B6B] dark:text-[#94A3B8] text-[12px]">Blocked trackers & ads</dt>
                    <dd className="font-mono tabular-nums font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {activeTab.blockedCount} blocked
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[#525B6B] dark:text-[#94A3B8] text-[12px]">JavaScript policy</dt>
                    <dd className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {settings.javascriptEnabled ? 'Enabled (isolated world)' : 'Disabled'}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[#525B6B] dark:text-[#94A3B8] text-[12px]">Sandbox enforcement</dt>
                    <dd className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                      Active (cannot be disabled)
                    </dd>
                  </div>
                </dl>

                <div className="pt-4 border-t border-[#E2E6EC] dark:border-[#222938] space-y-2">
                  <div className="text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8]">
                    Active User-Agent
                  </div>
                  <p className="font-mono text-[11px] text-[#111827] dark:text-[#F1F5F9] bg-[#F6F7F9] dark:bg-[#0B0E14] px-3 py-2 rounded-md break-all">
                    {activeUa}
                  </p>
                </div>

                {(settings.customCss.trim() || settings.userscripts.some((u) => u.enabled)) && (
                  <div className="pt-4 border-t border-[#E2E6EC] dark:border-[#222938] text-[12px] text-[#525B6B] dark:text-[#94A3B8] space-y-1">
                    {settings.customCss.trim() && (
                      <p>Custom CSS rule queued for injection ({settings.customCss.length} characters).</p>
                    )}
                    {settings.userscripts.some((u) => u.enabled) && (
                      <p>
                        Enabled userscripts:{' '}
                        {settings.userscripts
                          .filter((u) => u.enabled)
                          .map((u) => u.name)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab(settings.homepage)}
                    className="px-3.5 py-2 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
                  >
                    Back to Home
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('http://example.org')}
                    className="px-3.5 py-2 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
                  >
                    Test HTTP → HTTPS Upgrade
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('https://expired.badssl.test')}
                    className="px-3.5 py-2 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517]"
                  >
                    Test Certificate Warning
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {sidePanel && (
          <BrowserSidePanel
            activePanel={sidePanel}
            onClose={() => setSidePanel(null)}
            bookmarks={bookmarks}
            onAddBookmark={onAddBookmark}
            onDeleteBookmark={onDeleteBookmark}
            onImportBookmarks={onImportBookmarks}
            history={history}
            onClearHistory={onClearHistory}
            downloads={downloads}
            onTriggerSampleDownload={onTriggerSampleDownload}
            onUpdateDownloadStatus={onUpdateDownloadStatus}
            onRemoveDownload={onRemoveDownload}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onClearCache={onClearCache}
            onClearCookies={onClearCookies}
            onNavigate={(url, newTab) => {
              if (newTab) {
                onNewTab(url, false);
              } else {
                onNavigateTab(url);
              }
            }}
            notice={notice}
          />
        )}
      </div>
    </div>
  );
}
