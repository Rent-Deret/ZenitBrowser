import {
  Cpu,
  FolderGit2,
  Globe,
  Layers,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { AppSection } from '../types';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  open: boolean;
  onClose: () => void;
  tabCount: number;
  bookmarkCount: number;
  privateTabCount: number;
  desktopVisible?: boolean;
}

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof Globe }[] = [
  { id: 'browser', label: 'Browser Shell', icon: Globe },
  { id: 'runtime', label: 'Runtime Detector', icon: Cpu },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'repository', label: 'Repository', icon: FolderGit2 },
  { id: 'security', label: 'Security & Storage', icon: ShieldCheck },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  darkMode,
  onToggleDarkMode,
  open,
  onClose,
  tabCount,
  bookmarkCount,
  privateTabCount,
  desktopVisible = true,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#111621] border-r border-[#E2E6EC] dark:border-[#222938]">
      <div>
        <div className="flex items-center justify-between h-14 px-5 border-b border-[#E2E6EC] dark:border-[#222938]">
          <button
            type="button"
            onClick={() => onSelectSection('browser')}
            className="text-[15px] font-bold tracking-tight text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
          >
            ZenitBrowser
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Primary workspace navigation" className="p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id);
                  onClose();
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded-md transition-colors duration-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                  active
                    ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA]'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 pt-4 mt-2 border-t border-[#E2E6EC] dark:border-[#222938]">
          <p className="text-[12px] font-medium text-[#525B6B] dark:text-[#94A3B8] mb-2">
            Session Overview
          </p>
          <dl className="space-y-1.5 text-[12px]">
            <div className="flex items-center justify-between">
              <dt className="text-[#525B6B] dark:text-[#94A3B8]">Open tabs</dt>
              <dd className="font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">{tabCount}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#525B6B] dark:text-[#94A3B8]">Private tabs</dt>
              <dd className="font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">{privateTabCount}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#525B6B] dark:text-[#94A3B8]">Bookmarks</dt>
              <dd className="font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">{bookmarkCount}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#525B6B] dark:text-[#94A3B8]">VAL contract</dt>
              <dd className="font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">v1.0.0</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="p-3 border-t border-[#E2E6EC] dark:border-[#222938] space-y-2">
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-full flex items-center justify-between px-3 py-2 text-[13px] font-medium rounded-md text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] hover:text-[#111827] dark:hover:text-[#F1F5F9] transition-colors duration-100 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
        >
          <span className="flex items-center gap-2">
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>Theme</span>
          </span>
          <span className="font-mono text-[11px]">{darkMode ? 'Dark' : 'Light'}</span>
        </button>
        <p className="px-3 text-[11px] leading-relaxed text-[#6B7280] dark:text-[#7C879C]">
          One Browser Shell. Zero Bundled Rendering Engines.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {desktopVisible && (
        <aside className="hidden lg:block w-[224px] shrink-0 h-screen sticky top-0">
          {navContent}
        </aside>
      )}

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Dismiss navigation overlay"
            className="fixed inset-0 bg-black/40"
            onClick={onClose}
          />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
