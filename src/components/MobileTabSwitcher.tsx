import { EyeOff, Plus, RotateCcw, X } from 'lucide-react';
import type { TabRecord } from '../types';

interface MobileTabSwitcherProps {
  open: boolean;
  tabs: TabRecord[];
  activeTabId: string;
  closedTabsCount: number;
  onClose: () => void;
  onSelectTab: (id: string) => void;
  onNewTab: (privateMode: boolean) => void;
  onCloseTab: (id: string) => void;
  onRestoreClosedTab: () => void;
}

export function MobileTabSwitcher({
  open,
  tabs,
  activeTabId,
  closedTabsCount,
  onClose,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onRestoreClosedTab,
}: MobileTabSwitcherProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Open tabs"
      className="fixed inset-0 z-50 md:hidden flex flex-col justify-end"
    >
      <button
        type="button"
        aria-label="Dismiss tab switcher"
        className="absolute inset-0 bg-black/45"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[82vh] bg-white dark:bg-[#111621] border-t border-[#E2E6EC] dark:border-[#222938] rounded-t-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E6EC] dark:border-[#222938]">
          <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Tabs ({tabs.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tab switcher"
            className="p-1.5 rounded-md text-[#525B6B] dark:text-[#94A3B8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="flex-1 overflow-y-auto divide-y divide-[#E2E6EC] dark:divide-[#222938]">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <li
                key={tab.id}
                className={`flex items-center justify-between gap-2 px-4 py-3 ${
                  active ? 'bg-[#EFF4FF] dark:bg-[#172542]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab(tab.id);
                    onClose();
                  }}
                  className="flex-1 min-w-0 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    {tab.privateMode && (
                      <EyeOff className="w-3.5 h-3.5 shrink-0 text-[#6D28D9] dark:text-[#A78BFA]" />
                    )}
                    <span className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                      {tab.title}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#525B6B] dark:text-[#94A3B8] truncate mt-0.5">
                    {active ? 'Active' : 'Background'} · {tab.privateMode ? 'Private · ' : ''}
                    {tab.url}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onCloseTab(tab.id)}
                  aria-label={`Close tab ${tab.title}`}
                  className="p-2 text-[#6B7280] hover:text-[#DC2626] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-2 p-3 border-t border-[#E2E6EC] dark:border-[#222938] bg-[#F9FAFB] dark:bg-[#0E131D]">
          <button
            type="button"
            onClick={() => {
              onNewTab(false);
              onClose();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 text-[13px] font-medium rounded-md bg-[#1D4ED8] text-white"
          >
            <Plus className="w-4 h-4" />
            New tab
          </button>
          <button
            type="button"
            onClick={() => {
              onNewTab(true);
              onClose();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 text-[13px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
          >
            <EyeOff className="w-4 h-4" />
            Private
          </button>
          {closedTabsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onRestoreClosedTab();
                onClose();
              }}
              aria-label="Restore closed tab"
              className="p-2.5 rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9]"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
