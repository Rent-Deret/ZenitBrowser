import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Globe,
  Home,
  LayoutGrid,
  Lock,
  Minimize2,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Star,
  X,
} from 'lucide-react';
import type {
  AppSection,
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  HistoryEntry,
  NetworkLogEntry,
  PageSourceResponse,
  SavedPageItem,
  SitePermissionRow,
  TabRecord,
} from '../types';
import {
  SEARCH_ENGINES,
  countTextOccurrences,
  extractOrigin,
  formatTruncatedUrl,
  stripHtmlToText,
} from '../utils/browserEngine';
import type { MenuActionContext } from '../menu/menuRegistry';
import { BrowserFeatureSheets, type FeatureSheetId } from './BrowserFeatureSheets';
import { BrowserSidePanel, type SidePanelTab } from './BrowserSidePanel';
import { FloatingBottomMenu } from './FloatingBottomMenu';
import { MobileTabSwitcher } from './MobileTabSwitcher';

interface BrowserShellViewProps {
  tabs: TabRecord[];
  activeTabId: string;
  closedTabsCount: number;
  sitePermissions: SitePermissionRow[];
  savedPages: SavedPageItem[];
  networkLog: NetworkLogEntry[];
  sourceState: { loading: boolean; data: PageSourceResponse | null };
  isReadingAloud: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleReadAloud: () => void;
  onFetchPageSource: (url: string) => Promise<PageSourceResponse | null>;
  onSaveCurrentPage: () => Promise<void>;
  onOpenSavedPage: (item: SavedPageItem) => void;
  onDeleteSavedPage: (id: string) => void;
  onClearNetworkLog: () => void;
  onShareCurrentPage: () => void;
  onTranslateCurrentPage: () => void;
  onAddToHomeScreen: () => void;
  onToggleOrientation: () => void;
  onPrintPage: () => void;
  onSelectTab: (id: string) => void;
  onNewTab: (url?: string, privateMode?: boolean) => void;
  onCloseTab: (id: string) => void;
  onClosePrivateTabs: () => void;
  onResetSessionHome: () => void;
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
  onClearData: (opts: {
    history: boolean;
    savedPages: boolean;
    cache: boolean;
    cookies: boolean;
    adRules: boolean;
    resetAll: boolean;
  }) => void;
  onOpenWorkspaceSection: (section: AppSection) => void;
  onShowNotice: (msg: string) => void;
  notice: string | null;
  focusAddressSignal: number;
  menuOpenSignal: number;
}

export function BrowserShellView({
  tabs,
  activeTabId,
  closedTabsCount,
  sitePermissions,
  savedPages,
  networkLog,
  sourceState,
  isReadingAloud,
  isFullscreen,
  onToggleFullscreen,
  onToggleReadAloud,
  onFetchPageSource,
  onSaveCurrentPage,
  onOpenSavedPage,
  onDeleteSavedPage,
  onClearNetworkLog,
  onShareCurrentPage,
  onTranslateCurrentPage,
  onAddToHomeScreen,
  onToggleOrientation,
  onPrintPage,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onClosePrivateTabs,
  onResetSessionHome,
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
  onClearData,
  onOpenWorkspaceSection,
  onShowNotice,
  notice,
  focusAddressSignal,
  menuOpenSignal,
}: BrowserShellViewProps) {
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const [addressDraft, setAddressDraft] = useState(activeTab?.url ?? '');
  const [addressFocused, setAddressFocused] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [sidePanel, setSidePanel] = useState<SidePanelTab | null>(null);
  const [panelWidth, setPanelWidth] = useState(360);
  const [mobileTabsOpen, setMobileTabsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<FeatureSheetId>(null);
  const [focusMenuItemId, setFocusMenuItemId] = useState<string | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const addressRef = useRef<HTMLInputElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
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

  useEffect(() => {
    if (menuOpenSignal > 0) {
      setMenuOpen((prev) => !prev);
    }
  }, [menuOpenSignal]);

  useEffect(() => {
    if (findOpen) {
      window.setTimeout(() => findInputRef.current?.focus(), 40);
    }
  }, [findOpen]);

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

  const activeOrigin = extractOrigin(activeTab.url);
  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.historyStack.length - 1;
  const isHttps = activeTab.url.startsWith('https://');
  const isLoading = activeTab.lifecycle === 'loading';
  const isExternalHttp =
    activeTab.url.startsWith('https://') || activeTab.url.startsWith('http://');
  const isBlockingDisabledForSite = settings.blockedBypassOrigins.includes(activeOrigin);

  const menuContext: MenuActionContext = {
    darkMode: settings.darkMode,
    desktopMode: !settings.mobileUserAgent,
    isBookmarked,
    isFullscreen,
    showImages: settings.showImages,
    isBlockingDisabledForSite,
    isReadingAloud,
    zoomPercent: settings.zoomPercent,
    currentUrl: activeTab.url,
    activeOrigin,
  };

  const togglePanel = (panel: SidePanelTab) => {
    setSidePanel((prev) => (prev === panel ? null : panel));
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeTab.url);
      setCopiedUrl(true);
      onShowNotice('URL copied to clipboard.');
      setTimeout(() => setCopiedUrl(false), 1500);
    } catch {
      onShowNotice('Clipboard unavailable in this context.');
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

  const handleMenuAction = (actionId: string) => {
    // Keep menu open only when toggling pure inline states if helpful; otherwise close for clarity
    switch (actionId) {
      case 'day-mode':
        onUpdateSettings({ darkMode: !settings.darkMode });
        onShowNotice(settings.darkMode ? 'Switched to Day mode.' : 'Switched to Dark mode.');
        return;
      case 'bookmarks':
        setMenuOpen(false);
        setSidePanel('bookmarks');
        return;
      case 'history':
        setMenuOpen(false);
        setSidePanel('history');
        return;
      case 'downloads':
        setMenuOpen(false);
        setSidePanel('downloads');
        return;
      case 'incognito':
        setMenuOpen(false);
        onNewTab(settings.homepage, true);
        onShowNotice('Opened private browsing tab.');
        return;
      case 'share':
        setMenuOpen(false);
        onShareCurrentPage();
        return;
      case 'add-bookmark':
        onToggleBookmark(activeTab.title, activeTab.url);
        return;
      case 'desktop-mode':
        onUpdateSettings({ mobileUserAgent: !settings.mobileUserAgent });
        onShowNotice(
          settings.mobileUserAgent
            ? 'Desktop User-Agent mode enabled (applied in native WebView adapters).'
            : 'Mobile User-Agent mode enabled (applied in native WebView adapters).',
        );
        return;
      case 'tools':
        setMenuOpen(false);
        setActiveSheet('tools');
        return;
      case 'settings':
        setMenuOpen(false);
        setSidePanel('settings');
        return;
      case 'find-in-page':
        setMenuOpen(false);
        setFindOpen(true);
        if (isExternalHttp && (!sourceState.data || sourceState.data.url !== activeTab.url)) {
          void onFetchPageSource(activeTab.url);
        }
        return;
      case 'save-page':
        setMenuOpen(false);
        void onSaveCurrentPage();
        return;
      case 'saved-pages':
        setMenuOpen(false);
        setActiveSheet('saved-pages');
        return;
      case 'translate':
        setMenuOpen(false);
        onTranslateCurrentPage();
        return;
      case 'view-source':
        setMenuOpen(false);
        setActiveSheet('source');
        void onFetchPageSource(activeTab.url);
        return;
      case 'fullscreen':
        setMenuOpen(false);
        onToggleFullscreen();
        return;
      case 'show-images':
        onUpdateSettings({ showImages: !settings.showImages });
        onShowNotice(
          settings.showImages
            ? 'Image display disabled for native adapters (iframe policy unaffected).'
            : 'Image display enabled.',
        );
        return;
      case 'resource-inspector':
        setMenuOpen(false);
        setSidePanel('security');
        return;
      case 'user-agent':
        setMenuOpen(false);
        setActiveSheet('user-agent');
        return;
      case 'network-log':
        setMenuOpen(false);
        setActiveSheet('network-log');
        return;
      case 'scan-qr':
        setMenuOpen(false);
        setActiveSheet('qr');
        return;
      case 'add-home':
        setMenuOpen(false);
        onAddToHomeScreen();
        return;
      case 'read-aloud':
        onToggleReadAloud();
        return;
      case 'print-pdf':
        setMenuOpen(false);
        onPrintPage();
        return;
      case 'orientation':
        setMenuOpen(false);
        onToggleOrientation();
        return;
      case 'disable-blocking': {
        const next = isBlockingDisabledForSite
          ? settings.blockedBypassOrigins.filter((o) => o !== activeOrigin)
          : [...settings.blockedBypassOrigins, activeOrigin];
        onUpdateSettings({ blockedBypassOrigins: next });
        onShowNotice(
          isBlockingDisabledForSite
            ? `Content blocking re-enabled for ${activeOrigin}.`
            : `Content blocking paused for ${activeOrigin}.`,
        );
        return;
      }
      case 'mark-ad':
        setMenuOpen(false);
        setActiveSheet('mark-ad');
        return;
      case 'zoom':
        setMenuOpen(false);
        setActiveSheet('zoom');
        return;
      case 'clear-data':
        setMenuOpen(false);
        setActiveSheet('clear-data');
        return;
      case 'customize-menu':
        setMenuOpen(false);
        setFocusMenuItemId(null);
        setActiveSheet('customize-menu');
        return;
      default:
        setMenuOpen(false);
    }
  };

  const displayedAddress = addressFocused
    ? addressDraft
    : formatTruncatedUrl(activeTab.url, 64);

  const iframeSandbox = settings.javascriptEnabled
    ? 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
    : 'allow-same-origin allow-forms';

  const findSearchHaystack =
    sourceState.data?.ok && sourceState.data.url === activeTab.url && sourceState.data.html
      ? stripHtmlToText(sourceState.data.html)
      : `${activeTab.title} ${activeTab.url}`;
  const findMatchCount = findQuery.trim()
    ? countTextOccurrences(findSearchHaystack, findQuery)
    : 0;

  const zoomScale = settings.zoomPercent / 100;

  return (
    <div className="flex flex-col h-screen bg-[#F4F6F9] dark:bg-[#080A0F] text-[#0F172A] dark:text-[#E8ECF3] overflow-hidden">
      {/* ==================== DESKTOP CHROME (>= 768px) ==================== */}
      {!isFullscreen && (
        <>
          <div className="hidden md:flex items-center gap-1 px-2.5 pt-1.5 bg-[#E9EDF3] dark:bg-[#0B0E14] border-b border-[#DCE1EA] dark:border-[#272D38]">
            <div role="tablist" aria-label="Browser tabs" className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto">
              {tabs.map((tab) => {
                const selected = tab.id === activeTab.id;
                return (
                  <div
                    key={tab.id}
                    className={`flex items-center gap-2 max-w-[220px] min-w-[120px] px-3 py-1.5 rounded-t-lg border border-b-0 text-[12px] shrink-0 transition-colors ${
                      selected
                        ? 'bg-white dark:bg-[#11151D] border-[#DCE1EA] dark:border-[#272D38] text-[#0F172A] dark:text-[#E8ECF3] font-medium'
                        : 'bg-transparent border-transparent text-[#5A6475] dark:text-[#8993A3] hover:bg-[#DCE1EA]/60 dark:hover:bg-[#191E28]'
                    }`}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => onSelectTab(tab.id)}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#68A9FF] rounded"
                    >
                      {tab.privateMode ? (
                        <EyeOff className="w-3.5 h-3.5 shrink-0 text-[#68A9FF]" />
                      ) : (
                        <Globe className="w-3.5 h-3.5 shrink-0 text-[#5A6475] dark:text-[#8993A3]" />
                      )}
                      <span className="truncate">{tab.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCloseTab(tab.id)}
                      aria-label={`Close tab ${tab.title}`}
                      title="Close tab (Ctrl+W)"
                      className="p-0.5 rounded hover:bg-[#DCE1EA] dark:hover:bg-[#272D38] text-[#5A6475] dark:text-[#8993A3] shrink-0"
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
                title="New tab (Ctrl+T)"
                className="p-1.5 rounded-lg text-[#5A6475] dark:text-[#8993A3] hover:bg-[#DCE1EA] dark:hover:bg-[#191E28]"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNewTab(settings.homepage, true)}
                aria-label="New private tab"
                title="New incognito tab (Ctrl+Shift+N)"
                className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded-lg text-[#5A6475] dark:text-[#8993A3] hover:bg-[#DCE1EA] dark:hover:bg-[#191E28] whitespace-nowrap shrink-0"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Private</span>
              </button>
              {closedTabsCount > 0 && (
                <button
                  type="button"
                  onClick={onRestoreClosedTab}
                  aria-label="Restore closed tab"
                  title="Restore last closed tab"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium rounded-lg text-[#5A6475] dark:text-[#8993A3] hover:bg-[#DCE1EA] dark:hover:bg-[#191E28] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              )}
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#11151D] border-b border-[#DCE1EA] dark:border-[#272D38]">
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                disabled={!canGoBack}
                onClick={() => onHistoryStep(-1)}
                aria-label="Go back"
                title="Back (Alt+Left)"
                className="p-1.5 rounded-lg text-[#5A6475] dark:text-[#8993A3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] disabled:opacity-35 disabled:pointer-events-none"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canGoForward}
                onClick={() => onHistoryStep(1)}
                aria-label="Go forward"
                title="Forward (Alt+Right)"
                className="p-1.5 rounded-lg text-[#5A6475] dark:text-[#8993A3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] disabled:opacity-35 disabled:pointer-events-none"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleReloadOrStop}
                aria-label={isLoading ? 'Stop loading' : 'Reload page'}
                title={isLoading ? 'Stop loading' : 'Reload (Ctrl+R)'}
                className="p-1.5 rounded-lg text-[#5A6475] dark:text-[#8993A3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28]"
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
              className="flex items-center gap-2 flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-[#DCE1EA] dark:border-[#272D38] bg-[#F4F6F9] dark:bg-[#080A0F] focus-within:border-[#2563EB] dark:focus-within:border-[#68A9FF]"
            >
              {activeTab.lifecycle === 'frame-blocked' || activeTab.lifecycle === 'error' ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#E66A72]" />
              ) : (
                <Lock
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isHttps ? 'text-[#36C98A]' : 'text-[#E66A72]'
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
                className="w-full min-w-0 bg-transparent text-[13px] font-mono text-[#0F172A] dark:text-[#E8ECF3] placeholder:font-sans placeholder:text-[#5A6475] dark:placeholder:text-[#8993A3] focus:outline-none truncate"
              />
              {settings.zoomPercent !== 100 && (
                <button
                  type="button"
                  onClick={() => setActiveSheet('zoom')}
                  title="Adjust zoom"
                  className="text-[11px] font-mono tabular-nums text-[#2563EB] dark:text-[#68A9FF] shrink-0"
                >
                  {settings.zoomPercent}%
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                aria-label="Copy URL"
                title="Copy URL"
                className="p-1 rounded text-[#5A6475] dark:text-[#8993A3] hover:text-[#2563EB] dark:hover:text-[#68A9FF] shrink-0"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#36C98A]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onToggleBookmark(activeTab.title, activeTab.url)}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
                title={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                className="p-1 rounded text-[#5A6475] dark:text-[#8993A3] hover:text-[#2563EB] dark:hover:text-[#68A9FF] shrink-0"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isBookmarked ? 'fill-[#2563EB] text-[#2563EB] dark:fill-[#68A9FF] dark:text-[#68A9FF]' : ''
                  }`}
                />
              </button>
            </form>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => togglePanel('security')}
                aria-label="Toggle security report"
                title="Runtime Security Report"
                className={`p-1.5 rounded-lg ${
                  sidePanel === 'security'
                    ? 'bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#68A9FF]/15 dark:text-[#68A9FF]'
                    : 'text-[#5A6475] dark:text-[#8993A3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Open browser action menu"
                title="Open floating action menu (Ctrl+M)"
                className={`p-1.5 rounded-lg ${
                  menuOpen
                    ? 'bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#68A9FF]/15 dark:text-[#68A9FF]'
                    : 'text-[#5A6475] dark:text-[#8993A3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ==================== MOBILE COMPACT HEADER (< 768px) ==================== */}
          <div className="flex md:hidden items-center gap-1.5 px-2.5 py-1.5 zb-safe-top bg-white dark:bg-[#11151D] border-b border-[#DCE1EA] dark:border-[#272D38]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onNavigateTab(addressDraft);
                (document.activeElement as HTMLElement | null)?.blur();
              }}
              className="flex items-center gap-2 flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-[#DCE1EA] dark:border-[#272D38] bg-[#F4F6F9] dark:bg-[#080A0F]"
            >
              <Lock
                className={`w-3.5 h-3.5 shrink-0 ${
                  isHttps ? 'text-[#36C98A]' : 'text-[#E66A72]'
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
                className="w-full min-w-0 bg-transparent text-[13px] font-mono text-[#0F172A] dark:text-[#E8ECF3] placeholder:font-sans placeholder:text-[#5A6475] dark:placeholder:text-[#8993A3] focus:outline-none truncate"
              />
              <button
                type="button"
                onClick={() => onToggleBookmark(activeTab.title, activeTab.url)}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark page'}
                className="p-0.5 text-[#5A6475] dark:text-[#8993A3] shrink-0"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isBookmarked ? 'fill-[#2563EB] text-[#2563EB] dark:fill-[#68A9FF] dark:text-[#68A9FF]' : ''
                  }`}
                />
              </button>
            </form>
            <button
              type="button"
              onClick={handleReloadOrStop}
              aria-label={isLoading ? 'Stop loading page' : 'Reload current page'}
              className="p-2 rounded-lg text-[#5A6475] dark:text-[#8993A3] shrink-0"
            >
              {isLoading ? <Square className="w-3.5 h-3.5" /> : <RotateCw className="w-4 h-4" />}
            </button>
          </div>
        </>
      )}

      {/* Real Loading Progress Line */}
      <div className="h-[2px] w-full bg-transparent shrink-0">
        {isLoading && (
          <div
            className="h-full bg-[#2563EB] dark:bg-[#68A9FF] transition-all duration-200"
            style={{ width: `${Math.max(12, activeTab.loadProgress)}%` }}
          />
        )}
      </div>

      {/* Find in Page Bar */}
      {findOpen && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#FFFFFF] dark:bg-[#11151D] border-b border-[#DCE1EA] dark:border-[#272D38] text-[12px]">
          <Search className="w-3.5 h-3.5 text-[#5A6475] dark:text-[#8993A3] shrink-0" />
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find in page source…"
            aria-label="Find in page"
            className="flex-1 min-w-0 bg-transparent focus:outline-none text-[#0F172A] dark:text-[#E8ECF3]"
          />
          <span className="font-mono tabular-nums text-[11px] text-[#5A6475] dark:text-[#8993A3] shrink-0">
            {sourceState.loading ? 'Scanning…' : findQuery.trim() ? `${findMatchCount} matches` : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setFindOpen(false);
              setFindQuery('');
            }}
            aria-label="Close find bar"
            className="p-1 text-[#5A6475] dark:text-[#8993A3] hover:text-[#E8ECF3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== MAIN CONTENT VIEWPORT + RESIZABLE PANEL ==================== */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[#F4F6F9] dark:bg-[#080A0F]">
          {activeTab.privateMode && !isFullscreen && (
            <div className="flex items-center justify-between gap-2 px-3 py-1 bg-[#191E28] border-b border-[#272D38] text-[11px] text-[#68A9FF]">
              <span className="truncate">Incognito · Excluded from history and session restore</span>
              <button
                type="button"
                onClick={() => onCloseTab(activeTab.id)}
                className="shrink-0 text-[#E8ECF3] hover:text-[#68A9FF]"
              >
                Exit
              </button>
            </div>
          )}

          {activeTab.lifecycle === 'frame-blocked' || activeTab.lifecycle === 'error' ? (
            <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex items-center justify-center">
              <div className="w-full max-w-[540px] space-y-4">
                <div className="flex items-center gap-2.5 text-[#E66A72]">
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <h1 className="text-[17px] font-semibold text-[#0F172A] dark:text-[#E8ECF3]">
                    {activeTab.lifecycle === 'frame-blocked'
                      ? 'Website restricts embedded web frames'
                      : 'Unable to verify remote host'}
                  </h1>
                </div>
                <p className="text-[13px] text-[#5A6475] dark:text-[#8993A3] leading-relaxed">
                  {activeTab.frameBlockedReason ??
                    'The remote host cannot be embedded inside a web iframe. Open it directly or use the native ZenitBrowser Linux (GTK4/WebKitGTK) or Android (System WebView) build.'}
                </p>
                <div className="font-mono text-[11px] text-[#0F172A] dark:text-[#E8ECF3] bg-white dark:bg-[#11151D] border border-[#DCE1EA] dark:border-[#272D38] px-3.5 py-2.5 rounded-xl break-words space-y-1">
                  <div>{activeTab.url}</div>
                  {activeTab.lastHttpStatus !== null && (
                    <div className="text-[#5A6475] dark:text-[#8993A3]">
                      HTTP {activeTab.lastHttpStatus}
                      {activeTab.xFrameOptions ? ` · X-Frame-Options: ${activeTab.xFrameOptions}` : ''}
                      {activeTab.cspFrameAncestors ? ` · CSP: ${activeTab.cspFrameAncestors}` : ''}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={activeTab.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium rounded-xl bg-[#2563EB] dark:bg-[#68A9FF] text-white dark:text-[#080A0F]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open directly
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet('source');
                      void onFetchPageSource(activeTab.url);
                    }}
                    className="px-4 py-2 text-[13px] font-medium rounded-xl border border-[#DCE1EA] dark:border-[#272D38] text-[#0F172A] dark:text-[#E8ECF3]"
                  >
                    View source
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePanel('security')}
                    className="px-4 py-2 text-[13px] font-medium rounded-xl border border-[#DCE1EA] dark:border-[#272D38] text-[#5A6475] dark:text-[#8993A3]"
                  >
                    Security report
                  </button>
                </div>
              </div>
            </div>
          ) : isExternalHttp && activeTab.lastHttpStatus === null && activeTab.lifecycle === 'loading' ? (
            <div className="flex-1 flex items-center justify-center p-6 text-[13px] text-[#5A6475] dark:text-[#8993A3]">
              Connecting to{' '}
              <span className="font-mono ml-1 text-[#0F172A] dark:text-[#E8ECF3]">
                {formatTruncatedUrl(activeTab.url, 42)}
              </span>
              …
            </div>
          ) : isExternalHttp ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div
                className="flex-1 w-full h-full overflow-auto bg-white"
              >
                <iframe
                  key={`${activeTab.id}-${activeTab.url}-${reloadTick}-${settings.javascriptEnabled}`}
                  src={activeTab.url}
                  title={activeTab.title}
                  sandbox={iframeSandbox}
                  referrerPolicy="no-referrer"
                  onLoad={() => onFrameLoaded(activeTab.id)}
                  style={
                    zoomScale !== 1
                      ? {
                          width: `${100 / zoomScale}%`,
                          height: `${100 / zoomScale}%`,
                          transform: `scale(${zoomScale})`,
                          transformOrigin: 'top left',
                        }
                      : undefined
                  }
                  className="w-full h-full border-0 bg-white block"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex items-center justify-center">
              <div className="w-full max-w-[540px] space-y-6">
                <div className="space-y-1">
                  <h1 className="text-[24px] font-semibold tracking-tight text-[#0F172A] dark:text-[#E8ECF3]">
                    ZenitBrowser
                  </h1>
                  <p className="text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                    Lightweight native cross-platform browser shell
                  </p>
                </div>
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
                    className="flex-1 min-w-0 px-3.5 py-2.5 text-[14px] rounded-xl border border-[#DCE1EA] dark:border-[#272D38] bg-white dark:bg-[#11151D] text-[#0F172A] dark:text-[#E8ECF3] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#68A9FF]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 text-[13px] font-medium rounded-xl bg-[#2563EB] dark:bg-[#68A9FF] text-white dark:text-[#080A0F] whitespace-nowrap"
                  >
                    Go
                  </button>
                </form>
                {bookmarks.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {bookmarks.slice(0, 8).map((bm) => (
                      <button
                        key={bm.id}
                        type="button"
                        onClick={() => onNavigateTab(bm.url)}
                        className="p-3 rounded-xl border border-[#DCE1EA] dark:border-[#272D38] bg-white dark:bg-[#11151D] hover:border-[#2563EB] dark:hover:border-[#68A9FF] text-left transition-colors"
                      >
                        <div className="text-[12px] font-medium truncate text-[#0F172A] dark:text-[#E8ECF3]">
                          {bm.title}
                        </div>
                        <div className="text-[10px] font-mono text-[#5A6475] dark:text-[#8993A3] truncate mt-0.5">
                          {formatTruncatedUrl(bm.url, 24)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Subtle toast notification */}
          {notice && (
            <div
              role="status"
              className="fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[90vw] px-3.5 py-2 rounded-full border border-[#DCE1EA] dark:border-[#272D38] bg-white/95 dark:bg-[#11151D]/95 text-[12px] text-[#0F172A] dark:text-[#E8ECF3] shadow-lg truncate pointer-events-none"
            >
              {notice}
            </div>
          )}

          {/* Immersive mode exit button */}
          {isFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label="Exit full screen"
              className="fixed bottom-4 right-4 z-40 p-2.5 rounded-full border border-[#272D38] bg-[#11151D]/90 text-[#E8ECF3] shadow-lg"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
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
            className="hidden md:block w-1 cursor-col-resize bg-transparent hover:bg-[#68A9FF]/40 transition-colors shrink-0"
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
            onRemoveDownload={(id) => onRemoveDownload(id)}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onClearCache={() => onShowNotice('Browser cache cleared for active profile.')}
            onClearCookies={() => onShowNotice('Cookies cleared for non-private contexts.')}
            onNavigate={(url, newTab) => {
              if (newTab) onNewTab(url, false);
              else onNavigateTab(url);
            }}
            notice={notice}
          />
        )}
      </div>

      {/* ==================== MOBILE BOTTOM NAVIGATION TOOLBAR (< 768px) ==================== */}
      {!isFullscreen && (
        <nav
          aria-label="Mobile browser navigation"
          className="flex md:hidden items-center justify-around h-[50px] zb-safe-bottom bg-white dark:bg-[#11151D] border-t border-[#DCE1EA] dark:border-[#272D38] shrink-0"
        >
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => onHistoryStep(-1)}
            aria-label="Mobile back"
            className="flex-1 h-full flex items-center justify-center text-[#0F172A] dark:text-[#E8ECF3] disabled:opacity-30"
          >
            <ArrowLeft className="w-[19px] h-[19px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => onHistoryStep(1)}
            aria-label="Mobile forward"
            className="flex-1 h-full flex items-center justify-center text-[#0F172A] dark:text-[#E8ECF3] disabled:opacity-30"
          >
            <ArrowRight className="w-[19px] h-[19px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab(settings.homepage)}
            aria-label="Mobile home"
            className="flex-1 h-full flex items-center justify-center text-[#0F172A] dark:text-[#E8ECF3]"
          >
            <Home className="w-[19px] h-[19px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setMobileTabsOpen(true)}
            aria-label={`Open tab switcher (${tabs.length} ${tabs.length === 1 ? 'tab' : 'tabs'})`}
            className="flex-1 h-full flex items-center justify-center"
          >
            <span className="min-w-[22px] h-[22px] px-1 inline-flex items-center justify-center rounded-[5px] border-[1.5px] border-[#0F172A] dark:border-[#E8ECF3] text-[11px] font-mono tabular-nums font-semibold">
              {tabs.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open browser action menu"
            className="flex-1 h-full flex items-center justify-center text-[#0F172A] dark:text-[#E8ECF3]"
          >
            <LayoutGrid className="w-[19px] h-[19px]" strokeWidth={1.7} />
          </button>
        </nav>
      )}

      {/* ==================== 3-PAGE FLOATING BOTTOM ACTION PANEL ==================== */}
      <FloatingBottomMenu
        open={menuOpen}
        menuState={settings.menuState}
        context={menuContext}
        onChangePage={(nextPage) =>
          onUpdateSettings({
            menuState: { ...settings.menuState, lastPage: nextPage },
          })
        }
        onSelectAction={handleMenuAction}
        onLongPressCustomize={(itemId) => {
          setMenuOpen(false);
          setFocusMenuItemId(itemId);
          setActiveSheet('customize-menu');
        }}
        onPowerAction={() => {
          setMenuOpen(false);
          setActiveSheet('power');
        }}
        onClose={() => setMenuOpen(false)}
      />

      {/* ==================== FEATURE SHEETS ==================== */}
      <BrowserFeatureSheets
        activeSheet={activeSheet}
        focusMenuItemId={focusMenuItemId}
        currentUrl={activeTab.url}
        currentTitle={activeTab.title}
        sourceState={sourceState}
        savedPages={savedPages}
        networkLog={networkLog}
        settings={settings}
        onClose={() => {
          setActiveSheet(null);
          setFocusMenuItemId(null);
        }}
        onRefreshSource={() => void onFetchPageSource(activeTab.url)}
        onOpenSavedPage={(item) => {
          onOpenSavedPage(item);
          setActiveSheet(null);
        }}
        onDeleteSavedPage={onDeleteSavedPage}
        onClearNetworkLog={onClearNetworkLog}
        onUpdateSettings={onUpdateSettings}
        onNavigateFromQr={(url) => onNavigateTab(url)}
        onClearData={onClearData}
        onOpenWorkspaceSection={onOpenWorkspaceSection}
        onCloseActiveTab={() => onCloseTab(activeTab.id)}
        onClosePrivateTabs={onClosePrivateTabs}
        onResetSessionHome={onResetSessionHome}
        onShowNotice={onShowNotice}
      />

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
