import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Download } from 'lucide-react';
import { buildMansionBlueprint, MECHANISM_SPECS, type MechanismSpec } from './data/mansionBlueprint';
import {
  downloadDatapackZip,
  generateDatapack,
  type McVersionTarget,
} from './utils/datapackBuilder';
import {
  MansionViewport,
  type CameraRequest,
  type CutawayMode,
  type DestructPhase,
} from './components/MansionViewport';
import { FileExplorer } from './components/FileExplorer';

const COMMAND_REFERENCE: Array<{ command: string; effect: string }> = [
  { command: '/function redstone_mansion:build', effect: 'Builds the full mansion and places the anchor marker at your feet' },
  { command: '/function redstone_mansion:menu', effect: 'Opens the clickable Java 26+ SNBT control panel in chat' },
  { command: '/function redstone_mansion:traps/open_all', effect: 'Snaps open foyer iron trap doors and crimson wing chutes' },
  { command: '/function redstone_mansion:traps/close_all', effect: 'Resets all automated trap doors flush with the floor' },
  { command: '/function redstone_mansion:passages/toggle_library', effect: 'Retracts or restores the west library bookshelf passage' },
  { command: '/function redstone_mansion:passages/toggle_throne', effect: 'Slides the east redstone throne open to reveal the vertical shaft' },
  { command: '/function redstone_mansion:passages/toggle_roof_hatch', effect: 'Opens or seals the hidden hatch to the detonator spire' },
  { command: '/function redstone_mansion:cannon/fire', effect: 'Launches a primed TNT shell south from the obsidian bastion cannon' },
  { command: '/function redstone_mansion:cannon/salvo', effect: 'Fires a 3-round spread salvo away from the mansion' },
  { command: '/function redstone_mansion:self_destruct/arm', effect: 'Starts the 10-second siren countdown and lights roof beacons' },
  { command: '/function redstone_mansion:self_destruct/abort', effect: 'Cancels the countdown and disarms any primed TNT charges' },
  { command: '/function redstone_mansion:give_remote', effect: 'Gives a named Manor Control Remote redstone torch item' },
  { command: '/function redstone_mansion:remove', effect: 'Clears the mansion plot and removes the anchor marker' },
];

const INSTALL_STEPS: Array<{ step: string; title: string; detail: string; code?: string }> = [
  {
    step: '01',
    title: 'Download the archive',
    detail: 'Click Download .zip in the top bar or File Explorer. Keep the archive zipped — Minecraft reads datapacks directly from compressed files.',
  },
  {
    step: '02',
    title: 'Place it in your world folder',
    detail: 'Move the downloaded .zip into your Minecraft Java save directory:',
    code: '.minecraft/saves/<YourWorld>/datapacks/',
  },
  {
    step: '03',
    title: 'Reload the world',
    detail: 'Open your world with commands enabled and run:',
    code: '/reload',
  },
  {
    step: '04',
    title: 'Build the mansion',
    detail: 'Stand in an open flat clearing (at least 26 × 26 blocks wide) and execute:',
    code: '/function redstone_mansion:build',
  },
];

export default function App() {
  const blueprint = useMemo(() => buildMansionBlueprint(), []);
  const [versionTarget, setVersionTarget] = useState<McVersionTarget>('26.1-26.2+');
  const datapack = useMemo(
    () => generateDatapack(versionTarget, blueprint),
    [versionTarget, blueprint]
  );

  const [cutaway, setCutaway] = useState<CutawayMode>('all');
  const [trapsOpen, setTrapsOpen] = useState(false);
  const [passagesOpen, setPassagesOpen] = useState(false);
  const [destructPhase, setDestructPhase] = useState<DestructPhase>('idle');
  const [countdownSeconds, setCountdownSeconds] = useState(5);
  const [cannonFireCount, setCannonFireCount] = useState(0);
  const [cameraRequest, setCameraRequest] = useState<CameraRequest | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const cameraSeqRef = useRef(0);
  const countdownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (destructPhase !== 'countdown') {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      return;
    }

    setCountdownSeconds(5);
    countdownTimerRef.current = window.setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          if (countdownTimerRef.current !== null) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          setDestructPhase('destroyed');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    };
  }, [destructPhase]);

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadDatapackZip(datapack);
    } finally {
      window.setTimeout(() => setDownloading(false), 350);
    }
  };

  const handleCopyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      window.setTimeout(() => setCopiedCmd(null), 1600);
    } catch {
      setCopiedCmd(null);
    }
  };

  const handleInspectMechanism = (spec: MechanismSpec) => {
    if (destructPhase === 'destroyed') {
      setDestructPhase('idle');
    }
    setCutaway(spec.cutaway);
    if (spec.actionKey === 'traps') {
      setTrapsOpen(true);
    } else if (spec.actionKey === 'passages') {
      setPassagesOpen(true);
    } else if (spec.actionKey === 'destruct') {
      setDestructPhase('countdown');
    } else if (spec.actionKey === 'cannon') {
      setCannonFireCount((prev) => prev + 1);
    }
    cameraSeqRef.current += 1;
    setCameraRequest({
      id: cameraSeqRef.current,
      position: spec.cameraPos,
      target: spec.cameraTarget,
    });
    document.getElementById('preview')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fa] text-[#14171f]">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 px-6 lg:px-10 bg-white/95 border-b border-zinc-200 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#preview"
          className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
        >
          Redstone Manor
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
          <a href="#preview" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
            3D Preview
          </a>
          <a href="#mechanisms" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
            Mechanisms
          </a>
          <a href="#files" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
            Datapack Files
          </a>
          <a href="#install" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
            Install Guide
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-70 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? 'Building zip...' : 'Download .zip'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Full-Viewport Interactive 3D Stage */}
        <section id="preview" className="relative w-full h-[calc(100vh-64px)] min-h-[540px] max-h-[820px] border-b border-zinc-200">
          <MansionViewport
            blueprint={blueprint}
            cutaway={cutaway}
            onCutawayChange={setCutaway}
            trapsOpen={trapsOpen}
            onToggleTraps={() => setTrapsOpen((prev) => !prev)}
            passagesOpen={passagesOpen}
            onTogglePassages={() => setPassagesOpen((prev) => !prev)}
            destructPhase={destructPhase}
            countdownSeconds={countdownSeconds}
            onTriggerDestruct={() => setDestructPhase('countdown')}
            onRebuild={() => setDestructPhase('idle')}
            cannonFireCount={cannonFireCount}
            onFireCannon={() => setCannonFireCount((prev) => prev + 1)}
            cameraRequest={cameraRequest}
          />
        </section>

        {/* Editorial Headline & Quantitative Metrics Row */}
        <section className="py-16 px-6 max-w-[1200px] mx-auto">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-zinc-500 mb-3">
              Minecraft Java 26+ · Datapack format 101.1 – 120.0 · 23 × 24 × 21 blocks
            </p>
            <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-zinc-950 leading-[1.1]">
              A mansion built from redstone and TNT, wired for controlled chaos.
            </h1>
            <p className="mt-4 text-base text-zinc-600 leading-relaxed max-w-2xl">
              Inspect every floor in 3D, trigger the automated trap doors, retract the hidden library and throne passages, and preview the staged self-destruct blast before dropping the ready-to-play datapack into your world.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-12 pt-10 border-t border-zinc-200">
            <div>
              <p className="text-3xl font-semibold text-zinc-950 tabular-nums">
                {blueprint.stats.totalBlocks.toLocaleString()}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Total blueprint blocks</p>
            </div>
            <div>
              <p className="text-3xl font-semibold text-[#b91c1c] tabular-nums">
                {blueprint.stats.tntCount.toLocaleString()}
              </p>
              <p className="text-xs text-zinc-500 mt-1">TNT blocks &amp; core charges</p>
            </div>
            <div>
              <p className="text-3xl font-semibold text-zinc-950 tabular-nums">
                {blueprint.stats.redstoneCount.toLocaleString()}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Redstone &amp; logic components</p>
            </div>
            <div>
              <p className="text-3xl font-semibold text-zinc-950 tabular-nums">
                {datapack.totalCommands.toLocaleString()}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Compressed Java 26+ commands</p>
            </div>
          </div>
        </section>

        {/* Mechanisms Breakdown */}
        <section id="mechanisms" className="py-20 px-6 max-w-[1200px] mx-auto border-t border-zinc-200/90">
          <div className="mb-12">
            <p className="text-xs font-medium text-zinc-500 mb-2">Interactive Architecture</p>
            <h2 className="text-3xl font-semibold tracking-tight text-zinc-950">
              Built-in Mechanisms
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {MECHANISM_SPECS.map((spec) => (
              <article key={spec.id} className="flex flex-col justify-between pt-6 border-t border-zinc-300">
                <div>
                  <p className="text-xs font-mono text-[#b91c1c] mb-2">{spec.index}.</p>
                  <h3 className="text-xl font-semibold text-zinc-950 mb-3">
                    {spec.title}
                  </h3>
                  <p className="text-sm text-zinc-600 leading-relaxed mb-5">
                    {spec.summary}
                  </p>
                  <p className="text-xs text-zinc-500 font-mono mb-1 tabular-nums">
                    {spec.coords}
                  </p>
                  <p className="text-xs text-zinc-500 mb-6">
                    {spec.trigger}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleInspectMechanism(spec)}
                  className="self-start inline-flex items-center gap-1.5 text-sm font-medium text-zinc-950 hover:text-[#b91c1c] transition-colors pb-0.5 border-b border-zinc-900 hover:border-[#b91c1c] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Inspect in 3D</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Datapack File Explorer */}
        <FileExplorer
          datapack={datapack}
          versionTarget={versionTarget}
          onVersionChange={setVersionTarget}
          onDownloadZip={handleDownloadZip}
        />

        {/* Installation & Command Reference */}
        <section id="install" className="py-20 px-6 max-w-[1200px] mx-auto border-t border-zinc-200/90">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            <div>
              <p className="text-xs font-medium text-zinc-500 mb-2">Java 26+ Setup</p>
              <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 mb-8">
                Install in Four Steps
              </h2>

              <ol className="space-y-8">
                {INSTALL_STEPS.map((item) => (
                  <li key={item.step} className="grid grid-cols-[40px_1fr] gap-4">
                    <span className="font-mono text-sm font-semibold text-[#b91c1c] tabular-nums pt-0.5">
                      {item.step}.
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-zinc-950 mb-1">
                        {item.title}
                      </h3>
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        {item.detail}
                      </p>
                      {item.code && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 px-3 py-2 bg-[#14161b] text-zinc-100 rounded-md">
                          <code className="text-xs truncate">{item.code}</code>
                          <button
                            type="button"
                            onClick={() => handleCopyCommand(item.code!)}
                            aria-label={`Copy ${item.code}`}
                            className="text-zinc-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                          >
                            {copiedCmd === item.code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <p className="text-xs font-medium text-zinc-500 mb-2">Quick Reference</p>
              <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 mb-8">
                In-Game Commands
              </h2>

              <div className="border-t border-zinc-200 divide-y divide-zinc-200">
                {COMMAND_REFERENCE.map((row) => (
                  <div
                    key={row.command}
                    className="py-3 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <code className="text-xs font-medium text-[#991b1b] break-all">
                        {row.command}
                      </code>
                      <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
                        {row.effect}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCommand(row.command)}
                      aria-label={`Copy ${row.command}`}
                      className="p-1.5 text-zinc-400 hover:text-zinc-900 rounded transition-colors shrink-0 cursor-pointer"
                    >
                      {copiedCmd === row.command ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white px-6 py-8">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>Redstone Manor · Compatible with Minecraft Java Edition 26+</p>
          <button
            type="button"
            onClick={handleDownloadZip}
            className="text-zinc-900 hover:text-[#b91c1c] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download {datapack.zipFilename}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
