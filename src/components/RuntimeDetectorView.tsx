import { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import type { DetectionReport, HostProbeResponse } from '../types';
import {
  SIMULATED_PROFILES,
  type SimulatedProfileId,
  buildLiveHostReport,
  scoreCapabilities,
} from '../utils/runtimeDetector';

const CAPABILITY_LABELS: Record<string, string> = {
  hardwareSandboxing: 'Hardware Sandboxing',
  privateEphemeralContexts: 'Private Ephemeral Contexts',
  customUserAgent: 'Custom User-Agent',
  javascriptExecution: 'JavaScript Execution',
  javascriptDisableToggle: 'JavaScript Disable Toggle',
  contentBlockerRules: 'Content Blocker Rules',
  customCssInjection: 'Custom CSS Injection',
  userscriptInjection: 'Userscript Injection',
  cookieManagement: 'Cookie Management',
  cacheClearing: 'Cache Clearing',
  certificateErrorIntercept: 'Certificate Error Intercept',
  permissionPromptsApi: 'Permission Prompts API',
  nativeDownloadIntercept: 'Native Download Intercept',
  processIsolation: 'Process Isolation',
  waylandSupport: 'Wayland Support',
  x11Support: 'X11 Support',
};

export function RuntimeDetectorView() {
  const [profile, setProfile] = useState<SimulatedProfileId>('live-host');
  const [probe, setProbe] = useState<HostProbeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const runProbe = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/host-probe');
      if (!res.ok) throw new Error('Host probe request failed.');
      const data = (await res.json()) as HostProbeResponse;
      setProbe(data);
    } catch {
      setError('Unable to reach local host probe endpoint.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runProbe();
  }, []);

  const report: DetectionReport | null =
    profile === 'live-host'
      ? probe
        ? buildLiveHostReport(probe)
        : null
      : SIMULATED_PROFILES[profile].report;

  const primaryCandidate = report?.candidates[0];

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-8 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC] dark:border-[#222938]">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
            Runtime Detector
          </h1>
          <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8] max-w-[65ch]">
            Inspects the host operating system and installed rendering runtimes using capability-based scoring. Never silently downloads or bundles a browser engine.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="runtime-profile" className="sr-only">
            Target OS profile
          </label>
          <select
            id="runtime-profile"
            value={profile}
            onChange={(e) => setProfile(e.target.value as SimulatedProfileId)}
            className="px-3 py-2 text-[13px] rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-white dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9]"
          >
            <option value="live-host">Live Host Machine Probe</option>
            {Object.entries(SIMULATED_PROFILES).map(([id, cfg]) => (
              <option key={id} value={id}>
                {cfg.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void runProbe()}
            aria-label="Re-run host runtime probe"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] bg-white dark:bg-[#111621] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Re-probe
          </button>
        </div>
      </header>

      {error && (
        <p className="text-[13px] text-[#DC2626] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#2A1517] px-4 py-3 rounded-md">
          {error}
        </p>
      )}

      {profile === 'live-host' && loading && !probe ? (
        <div className="space-y-3">
          <div className="h-20 rounded-lg bg-[#E5E7EB] dark:bg-[#1B2230] animate-pulse" />
          <div className="h-48 rounded-lg bg-[#E5E7EB] dark:bg-[#1B2230] animate-pulse" />
        </div>
      ) : report ? (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-6 border-b border-[#E2E6EC] dark:border-[#222938]">
            <div>
              <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Detected OS</p>
              <p className="mt-1 text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {report.hostOs}
              </p>
              <p className="font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
                {report.arch}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Selected Vendor</p>
              <p className="mt-1 text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {report.selectedVendor ? primaryCandidate?.displayName : 'None compatible'}
              </p>
              <p className="font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
                {profile === 'live-host' ? 'Live filesystem probe' : 'Target profile simulation'}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">VAL Contract</p>
              <p className="mt-1 font-mono tabular-nums text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                v{report.valApiVersion}
              </p>
              <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Versioned trait</p>
            </div>
            <div>
              <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Capability Score</p>
              <p className="mt-1 font-mono tabular-nums text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {primaryCandidate ? scoreCapabilities(primaryCandidate.capabilities) : 0} / 16
              </p>
              <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Verified flags</p>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Selection Decision
            </h2>
            <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8] leading-relaxed">
              {report.selectionReason}
            </p>
          </section>

          {profile === 'live-host' && probe && (
            <section className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E6EC] dark:border-[#222938]">
                <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Live Host Toolchain & Runtime Scan
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] text-left">
                  <thead className="bg-[#F9FAFB] dark:bg-[#0E131D] text-[#525B6B] dark:text-[#94A3B8] text-[12px]">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Dependency</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                      <th className="px-5 py-2.5 font-medium">Detected Path</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EC] dark:divide-[#222938]">
                    {[
                      { name: 'libwebkitgtk-6.0 / 4.1', ok: Boolean(probe.runtimes.webkitgtkPath), path: probe.runtimes.webkitgtkPath ?? 'Not installed' },
                      { name: 'libgtk-4', ok: Boolean(probe.runtimes.gtk4Path), path: probe.runtimes.gtk4Path ?? 'Not installed' },
                      { name: 'rustc', ok: probe.toolchains.rustc.present, path: probe.toolchains.rustc.path ?? 'Not installed' },
                      { name: 'cargo', ok: probe.toolchains.cargo.present, path: probe.toolchains.cargo.path ?? 'Not installed' },
                      { name: 'pkg-config', ok: probe.toolchains.pkgConfig.present, path: probe.toolchains.pkgConfig.path ?? 'Not installed' },
                      { name: 'sqlite3 CLI', ok: probe.toolchains.sqlite3.present, path: probe.toolchains.sqlite3.path ?? 'Not installed' },
                      { name: 'node', ok: probe.toolchains.node.present, path: probe.toolchains.node.path ?? 'Not installed' },
                    ].map((row) => (
                      <tr key={row.name}>
                        <td className="px-5 py-2.5 font-medium text-[#111827] dark:text-[#F1F5F9]">
                          {row.name}
                        </td>
                        <td
                          className={`px-5 py-2.5 font-medium ${
                            row.ok
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#D97706] dark:text-[#FBBF24]'
                          }`}
                        >
                          {row.ok ? 'Available' : 'Missing'}
                        </td>
                        <td className="px-5 py-2.5 font-mono text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
                          {row.path}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {primaryCandidate && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E2E6EC] dark:border-[#222938]">
                  <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Capability Negotiation Matrix
                  </h2>
                  <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
                    {primaryCandidate.displayName} · min {primaryCandidate.minimumVersion}
                  </p>
                </div>
                <ul className="divide-y divide-[#E2E6EC] dark:divide-[#222938] text-[13px]">
                  {Object.entries(primaryCandidate.capabilities).map(([key, supported]) => (
                    <li key={key} className="flex items-center justify-between px-5 py-2">
                      <span className="text-[#111827] dark:text-[#F1F5F9]">
                        {CAPABILITY_LABELS[key] ?? key}
                      </span>
                      <span
                        className={`text-[12px] font-medium ${
                          supported
                            ? 'text-[#16A34A] dark:text-[#4ADE80]'
                            : 'text-[#6B7280] dark:text-[#94A3B8]'
                        }`}
                      >
                        {supported ? 'Supported' : 'Unavailable'}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="space-y-6">
                <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg p-5 space-y-3">
                  <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Missing Dependencies
                  </h2>
                  {primaryCandidate.missingDependencies.length === 0 ? (
                    <p className="text-[13px] text-[#16A34A] dark:text-[#4ADE80]">
                      All required runtime dependencies are satisfied.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-[13px] text-[#525B6B] dark:text-[#94A3B8] list-disc list-inside">
                      {primaryCandidate.missingDependencies.map((dep) => (
                        <li key={dep}>{dep}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      Actionable Installation Instructions
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleCopy(primaryCandidate.installInstructions)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap"
                    >
                      {copiedCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCmd ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-3.5 rounded-md bg-[#F6F7F9] dark:bg-[#0B0E14] text-[12px] font-mono text-[#111827] dark:text-[#E2E8F0] overflow-x-auto whitespace-pre-wrap">
                    {primaryCandidate.installInstructions}
                  </pre>
                  <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">
                    ZenitBrowser displays commands for user-approved installation and never downloads or bundles an engine in the background.
                  </p>
                </div>
              </section>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
