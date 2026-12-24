import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FileJson, FileText } from 'lucide-react';
import {
  downloadSingleFile,
  VERSION_OPTIONS,
  type DatapackFile,
  type GeneratedDatapack,
  type McVersionTarget,
} from '../utils/datapackBuilder';

interface FileExplorerProps {
  datapack: GeneratedDatapack;
  versionTarget: McVersionTarget;
  onVersionChange: (target: McVersionTarget) => void;
  onDownloadZip: () => void;
}

const CATEGORY_LABELS: Record<DatapackFile['category'], string> = {
  meta: 'Manifest & Tags',
  core: 'Core Loop & Menu',
  build: 'Construction',
  traps: 'Trap Doors',
  passages: 'Secret Passages',
  cannon: 'TNT Cannon',
  self_destruct: 'Self-Destruct',
  docs: 'Documentation',
};

const CATEGORY_ORDER: DatapackFile['category'][] = [
  'meta',
  'core',
  'traps',
  'passages',
  'cannon',
  'self_destruct',
  'build',
  'docs',
];

function FileIcon({ path }: { path: string }) {
  if (path.endsWith('.json') || path.endsWith('.mcmeta')) {
    return <FileJson className="w-3.5 h-3.5 shrink-0 text-amber-600" />;
  }
  if (path.endsWith('.mcfunction')) {
    return <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#b91c1c]" />;
  }
  return <FileText className="w-3.5 h-3.5 shrink-0 text-zinc-500" />;
}

export function FileExplorer({
  datapack,
  versionTarget,
  onVersionChange,
  onDownloadZip,
}: FileExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<string>('pack.mcmeta');
  const [copied, setCopied] = useState(false);

  const selectedFile =
    datapack.files.find((f) => f.path === selectedPath) ?? datapack.files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const lines = selectedFile.content.split('\n');
  const maxLines = 220;
  const displayedLines = lines.slice(0, maxLines);
  const truncated = lines.length > maxLines;

  return (
    <section id="files" className="py-20 px-6 max-w-[1200px] mx-auto border-t border-zinc-200/90">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs font-medium text-zinc-500 mb-2">
            {datapack.files.length} files · {datapack.totalCommands.toLocaleString()} commands
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-zinc-900">
            Datapack Contents
          </h2>
          <p className="mt-2 text-sm text-zinc-600 max-w-xl leading-relaxed">
            Every command in this archive is compiled directly from the 3D blueprint above using Java 26+ singular function folders, SNBT text components, and lowercase entity NBT.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg"
            role="group"
            aria-label="Minecraft Java version target"
          >
            {VERSION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onVersionChange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  versionTarget === opt.id
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onDownloadZip}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] hover:bg-[#991b1b] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .zip</span>
          </button>
        </div>
      </div>

      {/* Split Explorer — single hairline border, single elevation */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] border border-zinc-200 rounded-xl overflow-hidden bg-white">
        {/* Left File Tree */}
        <aside className="border-b lg:border-b-0 lg:border-r border-zinc-200 bg-zinc-50/70 max-h-[520px] overflow-y-auto p-4">
          {CATEGORY_ORDER.map((cat) => {
            const groupFiles = datapack.files.filter((f) => f.category === cat);
            if (groupFiles.length === 0) return null;
            return (
              <div key={cat} className="mb-5 last:mb-0">
                <h3 className="text-[11px] font-semibold text-zinc-500 px-2 mb-1.5">
                  {CATEGORY_LABELS[cat]}
                </h3>
                <ul className="space-y-0.5">
                  {groupFiles.map((file) => {
                    const shortName = file.path.replace(/^data\/redstone_mansion\//, '');
                    const active = file.path === selectedFile.path;
                    return (
                      <li key={file.path}>
                        <button
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`w-full text-left px-2 py-1.5 rounded-md text-xs flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-zinc-900 text-white font-medium'
                              : 'text-zinc-700 hover:bg-zinc-200/70'
                          }`}
                        >
                          <FileIcon path={file.path} />
                          <span className="truncate font-mono text-[11px]">{shortName}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </aside>

        {/* Right File Viewer */}
        <div className="flex flex-col min-w-0 bg-[#14161b] text-zinc-100">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-white/10">
            <div className="min-w-0">
              <p className="font-mono text-xs text-zinc-200 truncate">{selectedFile.path}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                {selectedFile.description}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="px-2.5 py-1.5 text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSingleFile(selectedFile)}
                className="px-2.5 py-1.5 text-xs font-medium bg-white/8 hover:bg-white/15 border border-white/10 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save File</span>
              </button>
            </div>
          </div>

          <div className="overflow-auto max-h-[456px] p-5 text-[12px] leading-6 font-mono">
            <pre className="m-0">
              {displayedLines.map((line, idx) => {
                const isComment = line.trim().startsWith('#');
                return (
                  <div key={idx} className="flex">
                    <span className="w-10 shrink-0 text-right pr-4 select-none text-zinc-500 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className={isComment ? 'text-zinc-400' : 'text-zinc-100 whitespace-pre'}>
                      {line || ' '}
                    </span>
                  </div>
                );
              })}
            </pre>
            {truncated && (
              <p className="mt-4 pt-3 border-t border-white/10 text-xs text-zinc-400 font-sans">
                Showing first {maxLines} of {lines.length} lines. Download the .zip or click Save File to view the complete function.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
