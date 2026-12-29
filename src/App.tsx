/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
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
} from './types';
import {
  DEFAULT_SETTINGS,
  createDownloadEntry,
  createTab,
  derivePageTitle,
  navigateTab,
  resolveAddressInput,
  stepTabHistory,
} from './utils/browserEngine';

const STORAGE_KEY = 'zenitbrowser_state_v1';

const SEED_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm-1',
    title: 'Rust Documentation',
    url: 'https://doc.rust-lang.org/',
    folder: 'Engineering',
    createdAt: 1735300000000,
  },
  {
    id: 'bm-2',
    title: 'WebKitGTK Reference',
    url: 'https://webkitgtk.org/reference/',
    folder: 'Vendors',
    createdAt: 1735310000000,
  },
  {
    id: 'bm-3',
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
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        bookmarks: SEED_BOOKMARKS,
        history: [],
        permissions: SEED_PERMISSIONS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        security: {
          ...DEFAULT_SETTINGS.security,
          ...(parsed.settings?.security ?? {}),
        },
      },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : SEED_BOOKMARKS,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : SEED_PERMISSIONS,
    };
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      bookmarks: SEED_BOOKMARKS,
      history: [],
      permissions: SEED_PERMISSIONS,
    };
  }
}

export default function App() {
  const [persisted] = useState<PersistedState>(() => loadPersistedState());
  const [section, setSection] = useState<AppSection>('browser');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [settings, setSettings] = useState<BrowserSettings>(persisted.settings);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(persisted.bookmarks);
  const [history, setHistory] = useState<HistoryEntry[]>(persisted.history);
  const [permissions, setPermissions] = useState<SitePermissionRow[]>(persisted.permissions);
  const [downloads, setDownloads] = useState<DownloadEntry[]>([]);

  const [tabs, setTabs] = useState<TabRecord[]>(() => [
    createTab('tab-initial', persisted.settings.homepage || 'zenit://home', false, persisted.settings),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-initial');
  const [closedTabs, setClosedTabs] = useState<TabRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusAddressSignal, setFocusAddressSignal] = useState(0);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  // Persist non-private state to localStorage
  useEffect(() => {
    const payload: PersistedState = {
      settings,
      bookmarks,
      history,
      permissions,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, bookmarks, history, permissions]);

  // Advance active downloads smoothly
  useEffect(() => {
    const hasActive = downloads.some((d) => d.status === 'downloading' || d.status === 'queued');
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.status !== 'downloading' && item.status !== 'queued') return item;
          const nextReceived = Math.min(item.totalBytes, item.receivedBytes + Math.max(180_000, item.totalBytes * 0.25));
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

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 3200);
  };

  const recordHistoryIfStandard = (url: string, title: string, privateMode: boolean) => {
    if (privateMode || url.startsWith('zenit://') || url === 'about:blank') return;
    setHistory((prev) => [
      { id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, url, visitedAt: Date.now() },
      ...prev.slice(0, 99),
    ]);
  };

  const handleNewTab = (url = settings.homepage, privateMode = false) => {
    const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const next = createTab(id, url, privateMode, settings);
    setTabs((prev) => [...prev, next]);
    setActiveTabId(id);
    setSection('browser');
    recordHistoryIfStandard(next.url, next.title, privateMode);
  };

  const handleCloseTab = (id: string) => {
    setTabs((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target && !target.privateMode) {
        setClosedTabs((old) => [target, ...old.slice(0, 14)]);
      }
      const remaining = prev.filter((t) => t.id !== id);
      if (remaining.length === 0) {
        const replacement = createTab(`tab-${Date.now()}`, settings.homepage, false, settings);
        setActiveTabId(replacement.id);
        return [replacement];
      }
      if (activeTabId === id) {
        setActiveTabId(remaining[remaining.length - 1].id);
      }
      return remaining;
    });
  };

  const handleRestoreClosedTab = () => {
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
      return rest;
    });
  };

  const handleNavigateTab = (rawUrl: string) => {
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTabId) return tab;
        const updated = navigateTab(tab, rawUrl, settings);
        recordHistoryIfStandard(updated.url, updated.title, updated.privateMode);
        return updated;
      }),
    );
  };

  const handleHistoryStep = (delta: -1 | 1) => {
    setTabs((prev) =>
      prev.map((tab) => (tab.id === activeTabId ? stepTabHistory(tab, delta) : tab)),
    );
  };

  // Global keyboard shortcuts (Ctrl/Cmd+T, Ctrl/Cmd+L)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setSection('browser');
        setFocusAddressSignal((n) => n + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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
        tabCount={tabs.length}
        bookmarkCount={bookmarks.length}
        privateTabCount={tabs.filter((t) => t.privateMode).length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact mobile top bar */}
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

        <main className="flex-1 min-w-0">
          {section === 'browser' && (
            <BrowserShellView
              tabs={tabs}
              activeTabId={activeTabId}
              closedTabsCount={closedTabs.length}
              onSelectTab={setActiveTabId}
              onNewTab={handleNewTab}
              onCloseTab={handleCloseTab}
              onRestoreClosedTab={handleRestoreClosedTab}
              onNavigateTab={handleNavigateTab}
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
              onOpenSection={(target) => setSection(target)}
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
