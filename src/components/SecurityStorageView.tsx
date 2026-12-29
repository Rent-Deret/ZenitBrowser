import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { PermissionDecision, PermissionKey, SitePermissionRow } from '../types';
import { SQLITE_SCHEMA_TABLES } from '../data/architecture';

interface SecurityStorageViewProps {
  permissions: SitePermissionRow[];
  onUpdatePermission: (origin: string, key: PermissionKey, value: PermissionDecision) => void;
  onAddPermissionOrigin: (origin: string) => void;
  onRemovePermissionOrigin: (origin: string) => void;
  onClearCache: () => void;
  onClearCookies: () => void;
  onResetAllData: () => void;
  notice: string | null;
}

const PERMISSION_KEYS: { key: PermissionKey; label: string }[] = [
  { key: 'camera', label: 'Camera' },
  { key: 'microphone', label: 'Microphone' },
  { key: 'geolocation', label: 'Location' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'javascript', label: 'JavaScript' },
  { key: 'cookies', label: 'Cookies' },
];

export function SecurityStorageView({
  permissions,
  onUpdatePermission,
  onAddPermissionOrigin,
  onRemovePermissionOrigin,
  onClearCache,
  onClearCookies,
  onResetAllData,
  notice,
}: SecurityStorageViewProps) {
  const [newOrigin, setNewOrigin] = useState('');

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-8 space-y-10">
      <header className="space-y-1.5 pb-6 border-b border-[#E2E6EC] dark:border-[#222938]">
        <h1 className="text-[26px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
          Security & Shared Storage
        </h1>
        <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8] max-w-[68ch]">
          Per-site permissions, HTTPS-first enforcement, private session isolation, and engine-independent SQLite schema v1 persistence.
        </p>
      </header>

      {notice && (
        <p className="text-[13px] text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF4FF] dark:bg-[#172542] px-4 py-2.5 rounded-md">
          {notice}
        </p>
      )}

      {/* Per-site permissions table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Per-Site Permissions
            </h2>
            <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8]">
              Changes persist in engine-independent storage and apply via BrowserVendor::manage_permissions().
            </p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = newOrigin.trim();
              if (!trimmed) return;
              onAddPermissionOrigin(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
              setNewOrigin('');
            }}
          >
            <input
              type="text"
              value={newOrigin}
              onChange={(e) => setNewOrigin(e.target.value)}
              placeholder="https://example.org"
              aria-label="New origin for permissions"
              className="px-3 py-1.5 font-mono text-[12px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-white dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add origin
            </button>
          </form>
        </div>

        <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[12px] text-left">
              <thead className="bg-[#F9FAFB] dark:bg-[#0E131D] text-[#525B6B] dark:text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Origin</th>
                  {PERMISSION_KEYS.map((p) => (
                    <th key={p.key} className="px-3 py-2.5 font-medium whitespace-nowrap">
                      {p.label}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 font-medium text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {permissions.map((row) => (
                  <tr key={row.origin}>
                    <td className="px-4 py-2.5 font-mono text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap">
                      {row.origin}
                    </td>
                    {PERMISSION_KEYS.map((p) => (
                      <td key={p.key} className="px-3 py-2">
                        <select
                          aria-label={`${p.label} permission for ${row.origin}`}
                          value={row[p.key]}
                          onChange={(e) =>
                            onUpdatePermission(row.origin, p.key, e.target.value as PermissionDecision)
                          }
                          className="px-2 py-1 text-[12px] rounded border border-[#E2E6EC] dark:border-[#2A3346] bg-[#F9FAFB] dark:bg-[#0B0E14] text-[#111827] dark:text-[#F1F5F9]"
                        >
                          <option value="prompt">Prompt</option>
                          <option value="allow">Allow</option>
                          <option value="deny">Deny</option>
                        </select>
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRemovePermissionOrigin(row.origin)}
                        aria-label={`Remove origin ${row.origin}`}
                        className="p-1 text-[#6B7280] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Storage Actions */}
      <section className="flex flex-wrap items-center gap-3 pb-6 border-b border-[#E2E6EC] dark:border-[#222938]">
        <button
          type="button"
          onClick={onClearCache}
          className="px-4 py-2 text-[13px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-white dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
        >
          Clear cached data
        </button>
        <button
          type="button"
          onClick={onClearCookies}
          className="px-4 py-2 text-[13px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-white dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230]"
        >
          Clear cookies
        </button>
        <button
          type="button"
          onClick={onResetAllData}
          className="px-4 py-2 text-[13px] font-medium rounded-md border border-[#FECACA] dark:border-[#7F1D1D] text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517]"
        >
          Reset local profile
        </button>
      </section>

      {/* SQLite Schema v1 Reference */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
            SQLite Metadata Schema (v1)
          </h2>
          <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8]">
            Defined in <span className="font-mono text-[#111827] dark:text-[#F1F5F9]">crates/zenit-storage/src/lib.rs</span>. Private sessions open SQLite in-memory so zero browsing data touches disk.
          </p>
        </div>

        <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="bg-[#F9FAFB] dark:bg-[#0E131D] text-[#525B6B] dark:text-[#94A3B8] text-[12px]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Table</th>
                  <th className="px-5 py-2.5 font-medium">Key Columns</th>
                  <th className="px-5 py-2.5 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {SQLITE_SCHEMA_TABLES.map((tbl) => (
                  <tr key={tbl.name}>
                    <td className="px-5 py-2.5 font-mono text-[12px] font-medium text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap">
                      {tbl.name}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-[11px] text-[#525B6B] dark:text-[#94A3B8]">
                      {tbl.columns}
                    </td>
                    <td className="px-5 py-2.5 text-[#525B6B] dark:text-[#94A3B8]">
                      {tbl.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
