import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  Folder,
} from 'lucide-react';
import type { RepoNode } from '../types';

export function RepositoryView() {
  const [tree, setTree] = useState<RepoNode[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(
    new Set(['crates', 'vendors', 'apps', 'docs']),
  );
  const [selectedPath, setSelectedPath] = useState<string>('Cargo.toml');
  const [fileContent, setFileContent] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [loadingFile, setLoadingFile] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/repo/tree')
      .then((res) => res.json())
      .then((data: { tree?: RepoNode[] }) => {
        if (data.tree) setTree(data.tree);
      })
      .catch(() => setError('Unable to load repository structure.'));
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    setLoadingFile(true);
    setError(null);
    fetch(`/api/repo/file?path=${encodeURIComponent(selectedPath)}`)
      .then((res) => {
        if (!res.ok) throw new Error('File read error');
        return res.json();
      })
      .then((data: { content: string; size: number }) => {
        setFileContent(data.content);
        setFileSize(data.size);
      })
      .catch(() => setError(`Unable to load ${selectedPath}.`))
      .finally(() => setLoadingFile(false));
  }, [selectedPath]);

  const toggleDir = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const renderNodes = (nodes: RepoNode[], depth = 0) =>
    nodes.map((node) => {
      if (node.type === 'dir') {
        const isOpen = expanded.has(node.path);
        return (
          <div key={node.path}>
            <button
              type="button"
              onClick={() => toggleDir(node.path)}
              style={{ paddingLeft: `${12 + depth * 14}px` }}
              className="w-full flex items-center gap-1.5 py-1.5 pr-3 text-left text-[12px] font-medium text-[#111827] dark:text-[#E2E8F0] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] rounded"
            >
              {isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
              )}
              <Folder className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" />
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && node.children && <div>{renderNodes(node.children, depth + 1)}</div>}
          </div>
        );
      }

      const active = selectedPath === node.path;
      return (
        <button
          key={node.path}
          type="button"
          onClick={() => setSelectedPath(node.path)}
          style={{ paddingLeft: `${28 + depth * 14}px` }}
          className={`w-full flex items-center gap-1.5 py-1.5 pr-3 text-left text-[12px] rounded transition-colors ${
            active
              ? 'bg-[#EFF4FF] text-[#1D4ED8] dark:bg-[#172542] dark:text-[#60A5FA] font-medium'
              : 'text-[#525B6B] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{node.name}</span>
        </button>
      );
    });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fileContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-8 space-y-6">
      <header className="space-y-1.5 pb-6 border-b border-[#E2E6EC] dark:border-[#222938]">
        <h1 className="text-[26px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
          Repository & Build Status
        </h1>
        <p className="text-[14px] text-[#525B6B] dark:text-[#94A3B8]">
          Live read-only browser over the generated <span className="font-mono text-[#111827] dark:text-[#F1F5F9]">ZenitBrowser/</span> Cargo workspace on disk.
        </p>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-4 border-b border-[#E2E6EC] dark:border-[#222938] text-[13px]">
        <div>
          <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Core Logic Unit Tests (TypeScript)</p>
          <p className="mt-1 font-medium text-[#16A34A] dark:text-[#4ADE80]">11 / 11 passing (node:test)</p>
        </div>
        <div>
          <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Rust Cargo Build (this host)</p>
          <p className="mt-1 font-medium text-[#D97706] dark:text-[#FBBF24]">
            Not executed — rustc / libwebkitgtk missing
          </p>
        </div>
        <div>
          <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Android Tester APK (this host)</p>
          <p className="mt-1 font-medium text-[#D97706] dark:text-[#FBBF24]">
            Source ready — JDK / Android SDK missing
          </p>
        </div>
        <div>
          <p className="text-[12px] text-[#525B6B] dark:text-[#94A3B8]">Web Shell Build</p>
          <p className="mt-1 font-medium text-[#111827] dark:text-[#F1F5F9]">Vite + TypeScript verified</p>
        </div>
      </section>

      {error && (
        <p className="text-[13px] text-[#DC2626] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#2A1517] px-4 py-2.5 rounded-md">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[540px]">
        <div className="lg:col-span-4 bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg p-3 overflow-y-auto max-h-[620px]">
          <div className="px-2 pb-2 mb-2 border-b border-[#E2E6EC] dark:border-[#222938] text-[12px] font-semibold text-[#525B6B] dark:text-[#94A3B8]">
            ZenitBrowser/
          </div>
          {renderNodes(tree)}
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-[#111621] border border-[#E2E6EC] dark:border-[#222938] rounded-lg flex flex-col overflow-hidden max-h-[620px]">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#E2E6EC] dark:border-[#222938] bg-[#F9FAFB] dark:bg-[#0E131D]">
            <div className="min-w-0">
              <span className="font-mono text-[12px] font-medium text-[#111827] dark:text-[#F1F5F9] truncate block">
                {selectedPath}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#525B6B] dark:text-[#94A3B8]">
                {fileSize.toLocaleString()} bytes
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium rounded-md border border-[#E2E6EC] dark:border-[#2A3346] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1B2230] whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy file'}
            </button>
          </div>
          <div className="flex-1 overflow-auto p-4 bg-[#FAFBFC] dark:bg-[#0B0E14]">
            {loadingFile ? (
              <p className="text-[13px] text-[#525B6B] dark:text-[#94A3B8]">Loading file...</p>
            ) : (
              <div className="text-[12px] leading-relaxed font-mono text-[#111827] dark:text-[#E2E8F0]">
                <table className="w-full border-collapse">
                  <tbody>
                    {fileContent.split('\n').map((line, index) => (
                      <tr key={index}>
                        <td className="select-none pr-4 text-right align-top tabular-nums text-[#94A3B8] dark:text-[#4B5563] w-10">
                          {index + 1}
                        </td>
                        <td className="whitespace-pre">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
