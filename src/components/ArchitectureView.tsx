import { useState } from 'react';
import {
  ARCHITECTURE_LAYERS,
  COMPATIBILITY_MATRIX,
  VENDOR_API_METHODS,
} from '../data/architecture';

export function ArchitectureView() {
  const [selectedLayerId, setSelectedLayerId] = useState(ARCHITECTURE_LAYERS[1].id);
  const selectedLayer =
    ARCHITECTURE_LAYERS.find((l) => l.id === selectedLayerId) ?? ARCHITECTURE_LAYERS[0];

  const statusTextClass = (status: string) => {
    if (status === 'Supported') return 'text-[#16A34A] dark:text-[#4ADE80]';
    if (status === 'Prototype Source') return 'text-[#1D4ED8] dark:text-[#60A5FA]';
    if (status === 'Partial') return 'text-[#D97706] dark:text-[#FBBF24]';
    return 'text-[#6B7280] dark:text-[#94A3B8]';
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-8 space-y-10">
      <header className="space-y-1.5 pb-6 border-b border-[#E2E6EC] dark:border-[#222938]">
        <h1 className="text-[26px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
          Layered Architecture & Compatibility
        </h1>
        <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8] max-w-[68ch]">
          ZenitBrowser separates browser UI and core Rust logic from host WebView APIs through the versioned Vendor Abstraction Layer (VAL v1.0.0).
        </p>
      </header>

      {/* Interactive 5-layer explorer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2" role="tablist" aria-label="Architecture layers">
          {ARCHITECTURE_LAYERS.map((layer) => {
            const active = layer.id === selectedLayer.id;
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedLayerId(layer.id)}
                className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#EFF4FF] border-[#1D4ED8] dark:bg-[#172542] dark:border-[#3B82F6]'
                    : 'bg-white dark:bg-[#111621] border-[#E2E6EC] dark:border-[#222938] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    {layer.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#525B6B] dark:text-[#94A3B8]">
                    {layer.order}
                  </span>
                </div>
                <div className="font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8] mt-0.5">
                  {layer.path}
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg p-6 space-y-5">
          <div className="space-y-1 pb-4 border-b border-[#E2E6EC] dark:border-[#222938]">
            <p className="font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
              {selectedLayer.order} · {selectedLayer.path}
            </p>
            <h2 className="text-[20px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
              {selectedLayer.title}
            </h2>
            <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8] leading-relaxed">
              {selectedLayer.summary}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-[12px] font-semibold text-[#525B6B] dark:text-[#94A3B8]">
              Responsibilities
            </h3>
            <ul className="space-y-1.5 text-[13px] text-[#111827] dark:text-[#E2E8F0] list-disc list-inside leading-relaxed">
              {selectedLayer.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#E2E6EC] dark:border-[#222938]">
            <h3 className="text-[12px] font-semibold text-[#525B6B] dark:text-[#94A3B8] mb-1.5">
              Dependencies
            </h3>
            <p className="font-mono text-[12px] text-[#111827] dark:text-[#F1F5F9]">
              {selectedLayer.dependencies.join(' · ')}
            </p>
          </div>
        </div>
      </section>

      {/* Platform Compatibility Matrix */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Platform Compatibility Matrix
          </h2>
          <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8]">
            No platform is marked supported until its native adapter passes real hardware integration tests.
          </p>
        </div>

        <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="bg-[#F9FAFB] dark:bg-[#0E131D] text-[#525B6B] dark:text-[#94A3B8] text-[12px]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Platform</th>
                  <th className="px-5 py-2.5 font-medium">Adapter Path</th>
                  <th className="px-5 py-2.5 font-medium">Host Runtime</th>
                  <th className="px-5 py-2.5 font-medium">Minimum</th>
                  <th className="px-5 py-2.5 font-medium">Phase</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {COMPATIBILITY_MATRIX.map((row) => (
                  <tr key={row.platform}>
                    <td className="px-5 py-3 font-medium text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap">
                      {row.platform}
                    </td>
                    <td className="px-5 py-3 font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8] whitespace-nowrap">
                      {row.adapter}
                    </td>
                    <td className="px-5 py-3 text-[#111827] dark:text-[#E2E8F0] whitespace-nowrap">
                      {row.runtime}
                    </td>
                    <td className="px-5 py-3 font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8] whitespace-nowrap">
                      {row.minimumVersion}
                    </td>
                    <td className="px-5 py-3 font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8] whitespace-nowrap">
                      {row.phase}
                    </td>
                    <td className={`px-5 py-3 font-medium whitespace-nowrap ${statusTextClass(row.status)}`}>
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* BrowserVendor Method Table */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
            BrowserVendor Trait Contract (VAL v1.0.0)
          </h2>
          <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8]">
            Unsupported capabilities must return VendorError::UnsupportedCapability explicitly.
          </p>
        </div>

        <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left">
              <thead className="bg-[#F9FAFB] dark:bg-[#0E131D] text-[#525B6B] dark:text-[#94A3B8] text-[12px]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Method</th>
                  <th className="px-5 py-2.5 font-medium">Purpose</th>
                  <th className="px-5 py-2.5 font-medium">WebKitGTK</th>
                  <th className="px-5 py-2.5 font-medium">Android</th>
                  <th className="px-5 py-2.5 font-medium">WebView2</th>
                  <th className="px-5 py-2.5 font-medium">WKWebView</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                {VENDOR_API_METHODS.map((row) => (
                  <tr key={row.method}>
                    <td className="px-5 py-2.5 font-mono text-[12px] font-medium text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap">
                      {row.method}
                    </td>
                    <td className="px-5 py-2.5 text-[#525B6B] dark:text-[#94A3B8]">
                      {row.purpose}
                    </td>
                    <td className={`px-5 py-2.5 text-[12px] font-medium whitespace-nowrap ${statusTextClass(row.webkitgtk)}`}>
                      {row.webkitgtk}
                    </td>
                    <td className={`px-5 py-2.5 text-[12px] font-medium whitespace-nowrap ${statusTextClass(row.android)}`}>
                      {row.android}
                    </td>
                    <td className={`px-5 py-2.5 text-[12px] font-medium whitespace-nowrap ${statusTextClass(row.webview2)}`}>
                      {row.webview2}
                    </td>
                    <td className={`px-5 py-2.5 text-[12px] font-medium whitespace-nowrap ${statusTextClass(row.wkwebview)}`}>
                      {row.wkwebview}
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
