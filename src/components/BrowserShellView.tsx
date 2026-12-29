import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  Globe,
  Home,
  Lock,
  Menu,
  PanelLeft,
  Plus,
  RotateCcw,
  RotateCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Square,
  Star,
  X,
} from 'lucide-react';
import type {
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  HistoryEntry,
  SitePermissionRow,
  TabRecord,
} from '../types';
import { SEARCH_ENGINES, formatTruncatedUrl } from '../utils/browserEngine';
import { BrowserSidePanel, type SidePanelTab } from './BrowserSidePanel';
import { MobileTabSwitcher } from './MobileTabSwitcher';

interface BrowserShellViewProps {
  tabs: TabRecord[];
  activeTabId: string;
  closedTabsCount: number;
  sitePermissions: SitePermissionRow[];
  sidebarVisible: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onSelectTab: (id: string) => void;
  onNewTab: (url?: string, privateMode?: boolean) => void;
  onCloseTab: (id: string) => void;
  onRestoreClosedTab: () => void;
  onNavigateTab: (url: string) => void;
  onStopLoading: (id: string) => void;
  onReloadTab: (id: string) => void;
  onFrameLoaded: (id: string) => void;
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
  notice: string | null;
  focusAddressSignal: number;
}

export function BrowserShellView({
  tabs,
  activeTabId,
  closedTabsCount,
  sitePermissions,
  sidebarVisible,
  onToggleSidebar,
  onOpenMobileMenu,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onRestoreClosedTab,
  onNavigateTab,
  onStopLoading,
  onReloadTab,
  onFrameLoaded,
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
  notice,
  focusAddressSignal,
}: BrowserShellViewProps) {
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const [addressDraft, setAddressDraft] = useState(activeTab?.url ?? '');
  const [addressFocused, setAddressFocused] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [sidePanel, setSidePanel] = useState<SidePanelTab | null>(null);
  const [panelWidth, setPanelWidth] = useState(360);
  const [mobileTabsOpen, setMobileTabsOpen] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const addressRef = useRef<HTMLInputElement | null>(null);
  const resizingRef = useRef(false);

  useEffect(() => {
    if (activeTab && !addressFocused) {
      setAddressDraft(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url, addressFocused]);

  useEffect(() => {
    if (focusAddressSignal > 0) {
      addressRef.current?.focus();
      addressRef.current?.select();
    }
  }, [focusAddressSignal]);

  // Resizable right side panel drag handler (desktop only)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!resizingRef.current) return;
      const next = Math.min(560, Math.max(280, window.innerWidth - e.clientX));
      setPanelWidth(next);
    };
    const onUp = () => {
      resizingRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!activeTab) return null;

  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.historyStack.length - 1;
  const isHttps = activeTab.url.startsWith('https://');
  const isLoading = activeTab.lifecycle === 'loading';
  const isExternalHttp =
    activeTab.url.startsWith('https://') || activeTab.url.startsWith('http://');

  const togglePanel = (panel: SidePanelTab) => {
    setSidePanel((prev) => (prev === panel ? null : panel));
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeTab.url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1500);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleReloadOrStop = () => {
    if (isLoading) {
      onStopLoading(activeTab.id);
    } else {
      setReloadTick((t) => t + 1);
      onReloadTab(activeTab.id);
    }
  };

  const displayedAddress = addressFocused
    ? addressDraft
    : formatTruncatedUrl(activeTab.url, 64);

  const iframeSandbox = settings.javascriptEnabled
    ? 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
    : 'allow-same-origin allow-forms';

  return (
    <div className="flex flex-col h-screen bg-[#F6F7F9] dark:bg-[#0B0E14] overflow-hidden">
      {/* ==================== DESKTOP CHROME (>= 768px) ==================== */}
      <div className="hidden md:flex items-center gap-1 px-2.5 pt-1.5 bg-[#ECEFF3] dark:bg-[#0E131D] border-b border-[#E2E6EC] dark:border-[#222938]">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarVisible ? 'Hide workspace sidebar' : 'Show workspace sidebar'}
          className="p-1.5 mb-1 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#1B2230] shrink-0"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div role="tablist" aria-label="Browser tabs" className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto">
          {tabs.map((tab) => {
            const selected = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                className={`flex items-center gap-2 max-w-[220px] min-w-[120px] px-3 py-1.5 rounded-t-md border border-b-0 text-[12px] shrink-0 ${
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
            onClick={() => onNewTab(settings.homepage, true)}
            aria-label="New private tab"
            className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#1B2230] whitespace-nowrap shrink-0"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Private</span>
          </button>
          {closedTabsCount > 0 && (
            <button
              type="button"
              onClick={onRestoreClosedTab}
              aria-label="Restore closed tab"
              className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#E4E8EE] dark:hover:bg-[#1B2230] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop navigation & address bar */}
      <div className="hidden md:flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#111621] border-b border-[#E2E6EC] dark:border-[#222938]">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => onHistoryStep(-1)}
            aria-label="Go back"
            className="p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] disabled:opacity-35 disabled:pointer-events-none"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => onHistoryStep(1)}
            aria-label="Go forward"
            className="p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] disabled:opacity-35 disabled:pointer-events-none"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReloadOrStop}
            aria-label={isLoading ? 'Stop loading' : 'Reload page'}
            className="p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
          >
            {isLoading ? <Square className="w-3.5 h-3.5" /> : <RotateCw className="w-4 h-4" />}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigateTab(addressDraft);
            addressRef.current?.blur();
          }}
          className="flex items-center gap-2 flex-1 min-w-0 px-3 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F6F7F9] dark:bg-[#0B0E14] focus-within:ring-2 focus-within:ring-[#1D4ED8]"
        >
          {activeTab.lifecycle === 'frame-blocked' || activeTab.lifecycle === 'error' ? (
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#D97706]" />
          ) : (
            <Lock
              className={`w-3.5 h-3.5 shrink-0 ${
                isHttps ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
            />
          )}
          <input
            ref={addressRef}
            type="text"
            value={displayedAddress}
            onFocus={() => {
              setAddressFocused(true);
              setAddressDraft(activeTab.url);
            }}
            onBlur={() => setAddressFocused(false)}
            onChange={(e) => setAddressDraft(e.target.value)}
            aria-label="Address bar"
            placeholder={`Search with ${SEARCH_ENGINES[settings.searchEngine].label} or enter URL`}
            className="w-full min-w-0 bg-transparent text-[13px] font-mono text-[#111827] dark:text-[#F1F5F9] placeholder:font-sans placeholder:text-[#6B7280] focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            aria-label="Copy URL"
            className="p-1 rounded text-[#6B7280] hover:text-[#1D4ED8] shrink-0"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onToggleBookmark(activeTab.title, activeTab.url)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
            className="p-1 rounded text-[#6B7280] hover:text-[#1D4ED8] shrink-0"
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
            onClick={() => togglePanel('security')}
            aria-label="Toggle security report"
            className={`p-1.5 rounded-md ${
              sidePanel === 'security'
                ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => togglePanel('bookmarks')}
            aria-label="Toggle bookmarks panel"
            className={`p-1.5 rounded-md ${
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
            className={`p-1.5 rounded-md ${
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
            className={`p-1.5 rounded-md ${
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
            className={`p-1.5 rounded-md ${
              sidePanel === 'settings'
                ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ==================== MOBILE COMPACT HEADER (< 768px) ==================== */}
      <div className="flex md:hidden items-center gap-2 px-2.5 py-2 bg-white dark:bg-[#111621] border-b border-[#E2E6EC] dark:border-[#222938]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigateTab(addressDraft);
            (document.activeElement as HTMLElement | null)?.blur();
          }}
          className="flex items-center gap-2 flex-1 min-w-0 px-3 py-1.5 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F6F7F9] dark:bg-[#0B0E14]"
        >
          <Lock
            className={`w-3.5 h-3.5 shrink-0 ${
              isHttps ? 'text-[#16A34A]' : 'text-[#D97706]'
            }`}
          />
          <input
            type="text"
            value={displayedAddress}
            onFocus={() => {
              setAddressFocused(true);
              setAddressDraft(activeTab.url);
            }}
            onBlur={() => setAddressFocused(false)}
            onChange={(e) => setAddressDraft(e.target.value)}
            aria-label="Mobile address bar"
            placeholder={`Search ${SEARCH_ENGINES[settings.searchEngine].label} or URL`}
            className="w-full min-w-0 bg-transparent text-[13px] font-mono text-[#111827] dark:text-[#F1F5F9] placeholder:font-sans focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={() => onToggleBookmark(activeTab.title, activeTab.url)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark page'}
            className="p-0.5 text-[#6B7280] shrink-0"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isBookmarked ? 'fill-[#1D4ED8] text-[#1D4ED8]' : ''
              }`}
            />
          </button>
        </form>
        <button
          type="button"
          onClick={handleReloadOrStop}
          aria-label={isLoading ? 'Stop loading page' : 'Reload current page'}
          className="p-2 rounded-md text-[#525B6B] dark:text-[#94A3B8] shrink-0"
        >
          {isLoading ? <Square className="w-3.5 h-3.5" /> : <RotateCw className="w-4 h-4" />}
        </button>
      </div>

      {/* Real Loading Progress Line */}
      <div className="h-[2px] w-full bg-transparent shrink-0">
        {isLoading && (
          <div
            className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all duration-200"
            style={{ width: `${Math.max(12, activeTab.loadProgress)}%` }}
          />
        )}
      </div>

      {/* ==================== MAIN CONTENT VIEWPORT + RESIZABLE PANEL ==================== */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white dark:bg-[#0B0E14]">
          {activeTab.privateMode && (
            <div className="px-3 py-1.5 bg-[#F5F3FF] dark:bg-[#1E1633] border-b border-[#DDD6FE] dark:border-[#4C1D95] text-[11px] text-[#5B21B6] dark:text-[#DDD6FE] truncate">
              Private tab · Excluded from persistent history and session restore
            </div>
          )}

          {activeTab.lifecycle === 'frame-blocked' || activeTab.lifecycle === 'error' ? (
            <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex items-start justify-center">
              <div className="w-full max-w-[620px] space-y-4">
                <div className="flex items-center gap-2.5 text-[#D97706] dark:text-[#FBBF24]">
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <h1 className="text-[18px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    {activeTab.lifecycle === 'frame-blocked'
                      ? 'Website restricts embedded web frames'
                      : 'Unable to verify remote host'}
                  </h1>
                </div>
                <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8] leading-relaxed">
                  {activeTab.frameBlockedReason ??
                    'The remote server could not be embedded or reached from this web host. Use the native ZenitBrowser Linux (GTK4/WebKitGTK) or Android (System WebView) app for unrestricted direct rendering.'}
                </p>
                <div className="font-mono text-[12px] text-[#111827] dark:text-[#F1F5F9] bg-[#F6F7F9] dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] px-3 py-2.5 rounded-md break-all space-y-1">
                  <div>URL: {activeTab.url}</div>
                  {activeTab.lastHttpStatus !== null && (
                    <div>HTTP status: {activeTab.lastHttpStatus}</div>
                  )}
                  {activeTab.xFrameOptions && (
                    <div>X-Frame-Options: {activeTab.xFrameOptions}</div>
                  )}
                  {activeTab.cspFrameAncestors && (
                    <div>CSP frame-ancestors: {activeTab.cspFrameAncestors}</div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={activeTab.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in browser tab
                  </a>
                  <button
                    type="button"
                    onClick={() => togglePanel('security')}
                    className="px-4 py-2 text-[13px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
                  >
                    Security report
                  </button>
                </div>
              </div>
            </div>
          ) : isExternalHttp && activeTab.lastHttpStatus === null && activeTab.lifecycle === 'loading' ? (
            <div className="flex-1 flex items-center justify-center p-6 text-[13px] text-[#525B6B] dark:text-[#94A3B8]">
              Checking frame headers for <span className="font-mono ml-1 text-[#111827] dark:text-[#F1F5F9]">{formatTruncatedUrl(activeTab.url, 48)}</span>…
            </div>
          ) : isExternalHttp ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between gap-2 px-3 py-1 bg-[#F9FAFB] dark:bg-[#0E131D] border-b border-[#E2E6EC] dark:border-[#222938] text-[11px] text-[#525B6B] dark:text-[#94A3B8]">
                <span className="truncate font-mono">
                  {activeTab.lastHttpStatus ? `HTTP ${activeTab.lastHttpStatus} · ` : ''}
                  {activeTab.upgradedFromHttp ? 'Upgraded HTTP→HTTPS · ' : ''}
                  Sandboxed web viewport ({settings.javascriptEnabled ? 'JS on' : 'JS off'})
                </span>
                <a
                  href={activeTab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap shrink-0"
                >
                  Open direct
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <iframe
                key={`${activeTab.id}-${activeTab.url}-${reloadTick}-${settings.javascriptEnabled}`}
                src={activeTab.url}
                title={activeTab.title}
                sandbox={iframeSandbox}
                referrerPolicy="no-referrer"
                onLoad={() => onFrameLoaded(activeTab.id)}
                className="flex-1 w-full h-full border-0 bg-white"
              />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex items-start justify-center">
              <div className="w-full max-w-[640px] space-y-5 py-8">
                <h1 className="text-[24px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
                  New Tab
                </h1>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onNavigateTab(addressDraft || settings.homepage);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={addressDraft === 'zenit://home' || addressDraft === 'about:blank' ? '' : addressDraft}
                    onChange={(e) => setAddressDraft(e.target.value)}
                    placeholder={`Search with ${SEARCH_ENGINES[settings.searchEngine].label} or enter URL`}
                    aria-label="Search or enter website URL"
                    className="flex-1 min-w-0 px-3.5 py-2 text-[14px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-[13px] font-medium rounded-md bg-[#1D4ED8] text-white whitespace-nowrap"
                  >
                    Go
                  </button>
                </form>
                {bookmarks.length > 0 && (
                  <ul className="divide-y divide-[#E2E6EC] dark:divide-[#222938] border-t border-[#E2E6EC] dark:border-[#222938]">
                    {bookmarks.slice(0, 6).map((bm) => (
                      <li key={bm.id}>
                        <button
                          type="button"
                          onClick={() => onNavigateTab(bm.url)}
                          className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                        >
                          <span className="text-[13px] font-medium truncate">{bm.title}</span>
                          <span className="text-[11px] font-mono text-[#525B6B] dark:text-[#94A3B8] truncate">
                            {bm.url}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Desktop resize handle */}
        {sidePanel && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize side panel"
            onPointerDown={() => {
              resizingRef.current = true;
            }}
            className="hidden md:block w-1 cursor-col-resize bg-transparent hover:bg-[#1D4ED8]/40 transition-colors shrink-0"
          />
        )}

        {sidePanel && (
          <BrowserSidePanel
            activePanel={sidePanel}
            width={panelWidth}
            activeTab={activeTab}
            sitePermissions={sitePermissions}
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
              if (newTab) onNewTab(url, false);
              else onNavigateTab(url);
            }}
            notice={notice}
          />
        )}
      </div>

      {/* ==================== MOBILE BOTTOM NAVIGATION TOOLBAR (< 768px) ==================== */}
      <nav
        aria-label="Mobile browser navigation"
        className="flex md:hidden items-center justify-around h-[52px] bg-white dark:bg-[#111621] border-t border-[#E2E6EC] dark:border-[#222938] shrink-0"
      >
        <button
          type="button"
          disabled={!canGoBack}
          onClick={() => onHistoryStep(-1)}
          aria-label="Mobile back"
          className="flex-1 h-full flex items-center justify-center text-[#111827] dark:text-[#F1F5F9] disabled:opacity-35"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          disabled={!canGoForward}
          onClick={() => onHistoryStep(1)}
          aria-label="Mobile forward"
          className="flex-1 h-full flex items-center justify-center text-[#111827] dark:text-[#F1F5F9] disabled:opacity-35"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab(settings.homepage)}
          aria-label="Mobile home"
          className="flex-1 h-full flex items-center justify-center text-[#111827] dark:text-[#F1F5F9]"
        >
          <Home className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setMobileTabsOpen(true)}
          aria-label={`Open tab switcher (${tabs.length} ${tabs.length === 1 ? 'tab' : 'tabs'})`}
          className="flex-1 h-full flex items-center justify-center"
        >
          <span className="min-w-[24px] h-[24px] px-1 inline-flex items-center justify-center rounded border border-[#111827] dark:border-[#F1F5F9] text-[12px] font-mono tabular-nums font-semibold">
            {tabs.length}
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open workspace menu"
          className="flex-1 h-full flex items-center justify-center text-[#111827] dark:text-[#F1F5F9]"
        >
          <Menu className="w-5 h-5" />
        </button>
      </nav>

      <MobileTabSwitcher
        open={mobileTabsOpen}
        tabs={tabs}
        activeTabId={activeTab.id}
        closedTabsCount={closedTabsCount}
        onClose={() => setMobileTabsOpen(false)}
        onSelectTab={onSelectTab}
        onNewTab={(priv) => onNewTab(settings.homepage, priv)}
        onCloseTab={onCloseTab}
        onRestoreClosedTab={onRestoreClosedTab}
      />
    </div>
  );
}
