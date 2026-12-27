// main application shell: wires the algorithm registry (src/algorithms) to the GUI (src/gui).
import { useEffect, useMemo, useState } from 'react';
import { AnimCtx, HoverCtx, cn } from './gui/context';
import { useEffectsHost } from './gui/effects';
import { LangCtx } from './gui/i18n';
import { RightPanel } from './gui/RightPanel';
import { Sidebar } from './gui/Sidebar';
import { TopBar } from './gui/TopBar';
import { Workspace } from './gui/Workspace';
import { Icon } from './gui/Icon';
import { useController } from './gui/useController';
import type { CSSProperties } from 'react';

export default function App() {
  const c = useController();
  useEffectsHost(c.fx, c.reduce);
  const [outBit, setOutBit] = useState<number | null>(null);
  const dur = c.reduce ? 40 : 450 / c.speed;
  const anim = useMemo(() => ({ speed: c.speed, dur, reduce: c.reduce }), [c.speed, dur, c.reduce]);
  const hover = useMemo(() => ({ outBit, setOutBit }), [outBit]);
  const langState = useMemo(() => ({ lang: c.lang, setLang: c.setLang, toggleLang: c.toggleLang }), [c.lang, c.setLang, c.toggleLang]);
  useEffect(() => {
    document.title = 'CryptoTool Suite — Interactive Cryptography Lab';
  }, []);

  const showRight = c.layout.theory.visible || c.layout.output.visible;
  const showMain = c.layout.workspace.visible || c.section !== 'algo';
  const showRestore = !c.layout.sidebar.visible || !c.layout.topbar.visible || (!showMain && c.section === 'algo');

  return (
    <LangCtx.Provider value={langState}>
    <AnimCtx.Provider value={anim}>
      <HoverCtx.Provider value={hover}>
        <div
          className="app-bg relative flex min-h-screen flex-col lg:h-screen lg:flex-row lg:overflow-hidden"
          style={{ ['--dur' as string]: `${dur}ms` } as CSSProperties}
        >
          <div className="fx-orbs" aria-hidden="true">
            <span className="fx-orb fx-orb-1" />
            <span className="fx-orb fx-orb-2" />
            <span className="fx-orb fx-orb-3" />
          </div>
          <Sidebar c={c} />
          <div className="relative z-10 flex min-w-0 flex-1 flex-col lg:min-h-0">
            <TopBar c={c} />
            <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 lg:flex-row">
              {showMain && (
                <main
                  id="step-visualizer"
                  className={cn(
                    'workspace-main panel min-w-0 flex-1 p-4 sm:p-5 lg:min-h-0 lg:overflow-y-auto',
                    c.playing && 'fx-live-pulse',
                  )}
                  style={{ zoom: c.layout.workspace.scale }}
                >
                  <Workspace c={c} />
                </main>
              )}
              {showRight && (
                <aside className="w-full shrink-0 lg:min-h-0 lg:w-[360px] lg:overflow-y-auto">
                  <RightPanel c={c} />
                </aside>
              )}
            </div>
          </div>
        </div>
        {c.section === 'algo' && (
          <nav className="mobile-dock lg:hidden" aria-label="Mobile playback controls">
            <button className="btn btn-primary" onClick={c.start} disabled={c.playing} aria-label="Start">
              <Icon name="play" size={14} />Start
            </button>
            <button className="btn btn-icon-only" onClick={c.back} disabled={!c.started} aria-label="Previous step">
              <Icon name="back" size={15} />
            </button>
            <button className="btn" onClick={c.next} disabled={c.finished && !c.playing} aria-label="Next step">
              <Icon name="next" size={14} />Next
            </button>
            <button className="btn btn-icon-only" onClick={c.pause} disabled={!c.playing} aria-label="Pause">
              <Icon name="pause" size={15} />
            </button>
            <button className="btn btn-icon-only" onClick={c.reset} disabled={!c.started} aria-label="Reset">
              <Icon name="reset" size={15} />
            </button>
          </nav>
        )}
        {showRestore && (
          <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 lg:bottom-4">
            {!c.layout.sidebar.visible && (
              <button className="btn btn-primary !text-[11px] shadow-lg" onClick={() => c.setPanelVisible('sidebar', true)}>
                Show Sidebar
              </button>
            )}
            {!c.layout.topbar.visible && (
              <button className="btn !text-[11px] shadow-lg" onClick={() => c.setPanelVisible('topbar', true)}>
                Show Top Bar
              </button>
            )}
            {!showMain && c.section === 'algo' && (
              <button className="btn !text-[11px] shadow-lg" onClick={() => c.setPanelVisible('workspace', true)}>
                Show Workspace
              </button>
            )}
          </div>
        )}
      </HoverCtx.Provider>
    </AnimCtx.Provider>
    </LangCtx.Provider>
  );
}
