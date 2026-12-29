/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { BrowserShellView } from './components/BrowserShellView';
import { RepositoryView } from './components/RepositoryView';
import { RuntimeDetectorView } from './components/RuntimeDetectorView';
import { SecurityStorageView } from './components/SecurityStorageView';
import { Sidebar } from './components/Sidebar';
import type {
  AppSection,
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  HistoryEntry,
  PermissionDecision,
  PermissionKey,
  SitePermissionRow,
  TabRecord,
  UrlInspectResponse,
} from './types';
import {
  DEFAULT_SETTINGS,
  createDownloadEntry,
  createTab,
  derivePageTitle,
  filterPersistableTabs,
  navigateTab,
  resolveAddressInput,
  stepTabHistory,
} from './utils/browserEngine';

const STORAGE_KEY = 'zenitbrowser_state_v1';

const SEED_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm-1',
    title: 'Startpage',
    url: 'https://www.startpage.com/',
    folder: 'Search',
    createdAt: 1735290000000,
  },
  {
    id: 'bm-2',
    title: 'Rust Documentation',
    url: 'https://doc.rust-lang.org/',
    folder: 'Engineering',
    createdAt: 1735300000000,
  },
  {
    id: 'bm-3',
    title: 'WebKitGTK Reference',
    url: 'https://webkitgtk.org/reference/',
    folder: 'Vendors',
    createdAt: 1735310000000,
  },
  {
    id: 'bm-4',
    title: 'GTK4 Documentation',
    url: 'https://docs.gtk.org/gtk4/',
    folder: 'Vendors',
    createdAt: 1735320000000,
  },
];

const SEED_PERMISSIONS: SitePermissionRow[] = [
  {
    origin: 'https://docs.gtk.org',
    camera: 'deny',
    microphone: 'deny',
    geolocation: 'deny',
    notifications: 'deny',
    javascript: 'allow',
    cookies: 'allow',
  },
  {
    origin: 'https://example.org',
    camera: 'prompt',
    microphone: 'prompt',
    geolocation: 'prompt',
    notifications: 'deny',
    javascript: 'allow',
    cookies: 'prompt',
  },
];

interface PersistedState {
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  permissions: SitePermissionRow[];
  tabs: TabRecord[];
  activeTabId: string | null;
  sidebarVisible: boolean;
}

function loadPersistedState(): PersistedState {
  const defaultTab = createTab(
    'tab-initial',
    DEFAULT_SETTINGS.homepage || 'https://www.startpage.com/',
    false,
    DEFAULT_SETTINGS,
  );
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        bookmarks: SEED_BOOKMARKS,
        history: [],
        permissions: SEED_PERMISSIONS,
        tabs: [defaultTab],
        activeTabId: defaultTab.id,
        sidebarVisible: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const mergedSettings: BrowserSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
      security: {
        ...DEFAULT_SETTINGS.security,
        ...(parsed.settings?.security ?? {}),
      },
    };
    const restoredTabs =
      Array.isArray(parsed.tabs) && parsed.tabs.length > 0
        ? filterPersistableTabs(parsed.tabs as TabRecord[])
        : [];
    const tabs =
      restoredTabs.length > 0
        ? restoredTabs
        : [createTab('tab-initial', mergedSettings.homepage || 'https://www.startpage.com/', false, mergedSettings)];
    const activeTabId =
      parsed.activeTabId && tabs.some((t) => t.id === parsed.activeTabId)
        ? parsed.activeTabId
        : tabs[0].id;

    return {
      settings: mergedSettings,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : SEED_BOOKMARKS,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : SEED_PERMISSIONS,
      tabs,
      activeTabId,
      sidebarVisible: typeof parsed.sidebarVisible === 'boolean' ? parsed.sidebarVisible : true,
    };
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      bookmarks: SEED_BOOKMARKS,
      history: [],
      permissions: SEED_PERMISSIONS,
      tabs: [defaultTab],
      activeTabId: defaultTab.id,
      sidebarVisible: true,
    };
  }
}

function isExternalHttpUrl(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://');
}

export default function App() {
  const [persisted] = useState<PersistedState>(() => loadPersistedState());
  const [section, setSection] = useState<AppSection>('browser');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState<boolean>(persisted.sidebarVisible);

  const [settings, setSettings] = useState<BrowserSettings>(persisted.settings);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(persisted.bookmarks);
  const [history, setHistory] = useState<HistoryEntry[]>(persisted.history);
  const [permissions, setPermissions] = useState<SitePermissionRow[]>(persisted.permissions);
  const [downloads, setDownloads] = useState<DownloadEntry[]>([]);

  const [tabs, setTabs] = useState<TabRecord[]>(persisted.tabs);
  const [activeTabId, setActiveTabId] = useState<string>(persisted.activeTabId ?? persisted.tabs[0].id);
  const [closedTabs, setClosedTabs] = useState<TabRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusAddressSignal, setFocusAddressSignal] = useState(0);

  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const tabsRef = useRef<TabRecord[]>(tabs);
  const activeTabIdRef = useRef<string>(activeTabId);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  // Cleanup any pending probes on unmount
  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    };
  }, []);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  // Persist non-private state & session tabs to localStorage
  useEffect(() => {
    const persistableTabs = filterPersistableTabs(tabs);
    const persistedActiveId = persistableTabs.some((t) => t.id === activeTabId)
      ? activeTabId
      : (persistableTabs[0]?.id ?? null);

    const payload: PersistedState = {
      settings,
      bookmarks,
      history,
      permissions,
      tabs: persistableTabs,
      activeTabId: persistedActiveId,
      sidebarVisible,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, bookmarks, history, permissions, tabs, activeTabId, sidebarVisible]);

  // Advance active downloads smoothly
  useEffect(() => {
    const hasActive = downloads.some((d) => d.status === 'downloading' || d.status === 'queued');
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.status !== 'downloading' && item.status !== 'queued') return item;
          const nextReceived = Math.min(
            item.totalBytes,
            item.receivedBytes + Math.max(180_000, item.totalBytes * 0.25),
          );
          return {
            ...item,
            receivedBytes: nextReceived,
            status: nextReceived >= item.totalBytes ? 'completed' : 'downloading',
          };
        }),
      );
    }, 650);
    return () => window.clearInterval(timer);
  }, [downloads]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 3200);
  }, []);

  const recordHistoryIfStandard = useCallback((url: string, title: string, privateMode: boolean) => {
    if (privateMode || url.startsWith('zenit://') || url === 'about:blank') return;
    setHistory((prev) => [
      { id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, url, visitedAt: Date.now() },
      ...prev.slice(0, 99),
    ]);
  }, []);

  const abortTabProbe = useCallback((tabId: string) => {
    const prev = controllersRef.current.get(tabId);
    if (prev) {
      prev.abort();
      controllersRef.current.delete(tabId);
    }
  }, []);

  const inspectTabUrl = useCallback(
    async (tabId: string, url: string) => {
      abortTabProbe(tabId);
      if (!isExternalHttpUrl(url)) {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  lifecycle: 'idle',
                  loadProgress: 0,
                  lastHttpStatus: null,
                  frameBlockedReason: null,
                  xFrameOptions: null,
                  cspFrameAncestors: null,
                }
              : t,
          ),
        );
        return;
      }

      const controller = new AbortController();
      controllersRef.current.set(tabId, controller);

      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? { ...t, lifecycle: 'loading', loadProgress: 35, frameBlockedReason: null }
            : t,
        ),
      );

      try {
        const res = await fetch(`/api/inspect-url?url=${encodeURIComponent(url)}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const data = (await res.json()) as UrlInspectResponse;
        if (controller.signal.aborted) return;

        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== tabId || t.url !== url) return t;
            if (!data.ok || data.reachable === false) {
              return {
                ...t,
                lifecycle: 'error',
                loadProgress: 100,
                lastHttpStatus: data.status ?? null,
                xFrameOptions: data.xFrameOptions ?? null,
                cspFrameAncestors: data.cspFrameAncestors ?? null,
                frameBlockedReason:
                  data.error ??
                  'Unable to verify the remote host from this web server. Open directly or use the native Linux (WebKitGTK) or Android (System WebView) app.',
              };
            }
            const nextTitle = data.title?.trim() || t.title;
            if (data.embeddable === false) {
              return {
                ...t,
                title: nextTitle,
                lifecycle: 'frame-blocked',
                loadProgress: 100,
                lastHttpStatus: data.status ?? null,
                xFrameOptions: data.xFrameOptions ?? null,
                cspFrameAncestors: data.cspFrameAncestors ?? null,
                frameBlockedReason:
                  data.frameReason ??
                  'This website sent headers that prevent embedding inside a web iframe.',
              };
            }
            return {
              ...t,
              title: nextTitle,
              lifecycle: 'loading',
              loadProgress: 75,
              lastHttpStatus: data.status ?? null,
              xFrameOptions: data.xFrameOptions ?? null,
              cspFrameAncestors: data.cspFrameAncestors ?? null,
              frameBlockedReason: null,
            };
          }),
        );
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId && t.url === url
              ? {
                  ...t,
                  lifecycle: 'error',
                  loadProgress: 100,
                  frameBlockedReason:
                    'Inspection request failed. Verify network access or open the URL in a direct browser tab.',
                }
              : t,
          ),
        );
      } finally {
        if (controllersRef.current.get(tabId) === controller) {
          controllersRef.current.delete(tabId);
        }
      }
    },
    [abortTabProbe],
  );

  // Probe the initial active tab on first mount if it is an external HTTP(S) URL
  const initialProbedRef = useRef(false);
  useEffect(() => {
    if (initialProbedRef.current) return;
    initialProbedRef.current = true;
    const initialActive = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
    if (initialActive && isExternalHttpUrl(initialActive.url)) {
      void inspectTabUrl(initialActive.id, initialActive.url);
    }
  }, [tabs, activeTabId, inspectTabUrl]);

  const handleSelectTab = useCallback((id: string) => {
    setActiveTabId(id);
    setTabs((prev) =>
      prev.map((t) => (t.id === id ? { ...t, lastActiveAt: Date.now() } : t)),
    );
  }, []);

  const handleNewTab = useCallback(
    (url = settings.homepage, privateMode = false) => {
      const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const next = createTab(id, url, privateMode, settings);
      setTabs((prev) => [...prev, next]);
      setActiveTabId(id);
      setSection('browser');
      recordHistoryIfStandard(next.url, next.title, privateMode);
      if (isExternalHttpUrl(next.url)) {
        void inspectTabUrl(id, next.url);
      }
    },
    [settings, recordHistoryIfStandard, inspectTabUrl],
  );

  const handleCloseTab = useCallback(
    (id: string) => {
      abortTabProbe(id);
      setTabs((prev) => {
        const target = prev.find((t) => t.id === id);
        if (target && !target.privateMode) {
          setClosedTabs((old) => [target, ...old.slice(0, 14)]);
        }
        const remaining = prev.filter((t) => t.id !== id);
        if (remaining.length === 0) {
          const replacement = createTab(`tab-${Date.now()}`, settings.homepage, false, settings);
          setActiveTabId(replacement.id);
          if (isExternalHttpUrl(replacement.url)) {
            void inspectTabUrl(replacement.id, replacement.url);
          }
          return [replacement];
        }
        if (activeTabIdRef.current === id) {
          setActiveTabId(remaining[remaining.length - 1].id);
        }
        return remaining;
      });
    },
    [abortTabProbe, settings, inspectTabUrl],
  );

  const handleRestoreClosedTab = useCallback(() => {
    setClosedTabs((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      const restored = createTab(
        `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        latest.url,
        false,
        settings,
      );
      setTabs((cur) => [...cur, restored]);
      setActiveTabId(restored.id);
      showNotice(`Restored tab: ${restored.title}`);
      if (isExternalHttpUrl(restored.url)) {
        void inspectTabUrl(restored.id, restored.url);
      }
      return rest;
    });
  }, [settings, showNotice, inspectTabUrl]);

  const handleNavigateTab = useCallback(
    (rawUrl: string) => {
      const targetId = activeTabIdRef.current;
      const current = tabsRef.current.find((t) => t.id === targetId);
      if (!current) return;
      const updated = navigateTab(current, rawUrl, settings);
      setTabs((prev) => prev.map((tab) => (tab.id === targetId ? updated : tab)));
      recordHistoryIfStandard(updated.url, updated.title, updated.privateMode);
      void inspectTabUrl(targetId, updated.url);
    },
    [settings, recordHistoryIfStandard, inspectTabUrl],
  );

  const handleReloadTab = useCallback(
    (tabId: string) => {
      const target = tabsRef.current.find((t) => t.id === tabId);
      if (!target) return;
      void inspectTabUrl(tabId, target.url);
    },
    [inspectTabUrl],
  );

  const handleStopLoading = useCallback(
    (tabId: string) => {
      abortTabProbe(tabId);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, lifecycle: 'idle', loadProgress: 0 } : t,
        ),
      );
    },
    [abortTabProbe],
  );

  const handleFrameLoaded = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== tabId) return t;
        if (t.lifecycle === 'frame-blocked' || t.lifecycle === 'error') return t;
        return { ...t, lifecycle: 'loaded', loadProgress: 100 };
      }),
    );
  }, []);

  const handleHistoryStep = useCallback(
    (delta: -1 | 1) => {
      const targetId = activeTabIdRef.current;
      const current = tabsRef.current.find((t) => t.id === targetId);
      if (!current) return;
      const updated = stepTabHistory(current, delta);
      if (updated === current) return;
      setTabs((prev) => prev.map((tab) => (tab.id === targetId ? updated : tab)));
      void inspectTabUrl(targetId, updated.url);
    },
    [inspectTabUrl],
  );

  const handleToggleSidebar = useCallback(() => {
    if (window.innerWidth < 1024) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarVisible((prev) => !prev);
    }
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'l') {
        e.preventDefault();
        setSection('browser');
        setFocusAddressSignal((n) => n + 1);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && key === 'n') {
        e.preventDefault();
        handleNewTab(settings.homepage, true);
      } else if ((e.metaKey || e.ctrlKey) && key === 't') {
        e.preventDefault();
        handleNewTab(settings.homepage, false);
      } else if ((e.metaKey || e.ctrlKey) && key === 'w') {
        e.preventDefault();
        handleCloseTab(activeTabIdRef.current);
      } else if ((e.metaKey || e.ctrlKey) && key === 'r') {
        e.preventDefault();
        handleReloadTab(activeTabIdRef.current);
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleHistoryStep(-1);
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleHistoryStep(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNewTab, handleCloseTab, handleReloadTab, handleHistoryStep, settings.homepage]);

  const handleToggleBookmark = (title: string, url: string) => {
    const existing = bookmarks.find((b) => b.url === url);
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      showNotice('Bookmark removed.');
    } else {
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}`,
          title: title || derivePageTitle(url),
          url,
          folder: 'General',
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      showNotice('Bookmark saved.');
    }
  };

  const handleAddBookmark = (title: string, rawUrl: string, folder: string) => {
    const resolved = resolveAddressInput(rawUrl, settings).url;
    setBookmarks((prev) => [
      {
        id: `bm-${Date.now()}`,
        title,
        url: resolved,
        folder,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    showNotice('Bookmark added.');
  };

  const handleUpdateSettings = (patch: Partial<BrowserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleTriggerSampleDownload = (filename: string, url: string, bytes: number) => {
    const entry = createDownloadEntry(url, filename, bytes, `dl-${Date.now()}`);
    setDownloads((prev) => [entry, ...prev]);
    showNotice(
      entry.riskFlagged
        ? `Queued ${entry.filename} (executable warning enabled).`
        : `Queued download: ${entry.filename}`,
    );
  };

  const handleResetAllData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(DEFAULT_SETTINGS);
    setBookmarks(SEED_BOOKMARKS);
    setHistory([]);
    setPermissions(SEED_PERMISSIONS);
    setDownloads([]);
    const fresh = createTab('tab-initial', DEFAULT_SETTINGS.homepage, false, DEFAULT_SETTINGS);
    setTabs([fresh]);
    setActiveTabId(fresh.id);
    setSidebarVisible(true);
    void inspectTabUrl(fresh.id, fresh.url);
    showNotice('Local profile reset to defaults.');
  };

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]">
      <Sidebar
        activeSection={section}
        onSelectSection={setSection}
        darkMode={settings.darkMode}
        onToggleDarkMode={() => handleUpdateSettings({ darkMode: !settings.darkMode })}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        desktopVisible={sidebarVisible}
        tabCount={tabs.length}
        bookmarkCount={bookmarks.length}
        privateTabCount={tabs.filter((t) => t.privateMode).length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact mobile top bar shown only for non-browser workspace views */}
        {section !== 'browser' && (
          <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between h-12 px-4 bg-white dark:bg-[#111621] border-b border-[#E2E6EC] dark:border-[#222938]">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-2 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-[15px] font-bold tracking-tight whitespace-nowrap shrink-0">
              ZenitBrowser
            </span>
            <button
              type="button"
              onClick={() => handleUpdateSettings({ darkMode: !settings.darkMode })}
              className="text-[12px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap shrink-0"
            >
              {settings.darkMode ? 'Light' : 'Dark'}
            </button>
          </header>
        )}

        <main className="flex-1 min-w-0">
          {section === 'browser' && (
            <BrowserShellView
              tabs={tabs}
              activeTabId={activeTabId}
              closedTabsCount={closedTabs.length}
              sitePermissions={permissions}
              sidebarVisible={sidebarVisible}
              onToggleSidebar={handleToggleSidebar}
              onOpenMobileMenu={() => setSidebarOpen(true)}
              onSelectTab={handleSelectTab}
              onNewTab={handleNewTab}
              onCloseTab={handleCloseTab}
              onRestoreClosedTab={handleRestoreClosedTab}
              onNavigateTab={handleNavigateTab}
              onStopLoading={handleStopLoading}
              onReloadTab={handleReloadTab}
              onFrameLoaded={handleFrameLoaded}
              onHistoryStep={handleHistoryStep}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
              onImportBookmarks={(items) => {
                setBookmarks((prev) => [...items, ...prev]);
                showNotice(`Imported ${items.length} bookmark(s).`);
              }}
              history={history}
              onClearHistory={() => {
                setHistory([]);
                showNotice('Browsing history cleared.');
              }}
              downloads={downloads}
              onTriggerSampleDownload={handleTriggerSampleDownload}
              onUpdateDownloadStatus={(id, status) =>
                setDownloads((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)))
              }
              onRemoveDownload={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onClearCache={() => showNotice('Browser cache cleared for active profile.')}
              onClearCookies={() => showNotice('Cookies cleared for non-private contexts.')}
              notice={notice}
              focusAddressSignal={focusAddressSignal}
            />
          )}

          {section === 'runtime' && <RuntimeDetectorView />}

          {section === 'architecture' && <ArchitectureView />}

          {section === 'repository' && <RepositoryView />}

          {section === 'security' && (
            <SecurityStorageView
              permissions={permissions}
              onUpdatePermission={(origin, key: PermissionKey, value: PermissionDecision) => {
                setPermissions((prev) =>
                  prev.map((row) => (row.origin === origin ? { ...row, [key]: value } : row)),
                );
                showNotice(`Updated ${key} for ${origin} to ${value}.`);
              }}
              onAddPermissionOrigin={(origin) => {
                if (permissions.some((r) => r.origin === origin)) return;
                setPermissions((prev) => [
                  {
                    origin,
                    camera: 'prompt',
                    microphone: 'prompt',
                    geolocation: 'prompt',
                    notifications: 'prompt',
                    javascript: 'allow',
                    cookies: 'prompt',
                  },
                  ...prev,
                ]);
              }}
              onRemovePermissionOrigin={(origin) =>
                setPermissions((prev) => prev.filter((r) => r.origin !== origin))
              }
              onClearCache={() => showNotice('HTTP and disk cache cleared.')}
              onClearCookies={() => showNotice('Persistent cookies cleared.')}
              onResetAllData={handleResetAllData}
              notice={notice}
            />
          )}
        </main>
      </div>
    </div>
  );
}
