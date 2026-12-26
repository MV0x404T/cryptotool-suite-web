import { useMemo } from 'react';
import type { AlgoStep } from '../algorithms';
import { cn } from './context';
import { STR } from './i18n';
import { useCipherText } from './effects';
import type { DesView } from '../algorithms/des';
import type { Sha1View } from '../algorithms/sha1';
import type { RsaView } from '../algorithms/rsa';
import type { DhView } from '../algorithms/dh';
import type { Rc4View } from '../algorithms/rc4';
import type { ChaView } from '../algorithms/chacha20';
import type { FinalView, OverviewView } from '../algorithms/types';
import { DesViews } from './views/DesView';
import { Sha1Views } from './views/Sha1View';
import { RsaViews } from './views/RsaView';
import { DhViews } from './views/DhView';
import { Rc4Views } from './views/Rc4View';
import { ChaChaViews } from './views/ChaChaView';
import { FinalPanel, OverviewPanel } from './views/shared';
import { KeyGenerator, Benchmarks, SettingsPanel } from './Utilities';
import { Chip } from './viz/widgets';
import type { Controller } from './useController';

function Body({ c }: { c: Controller }) {
  const step = c.step;
  const v = step.view as { kind: string };
  const frame = c.cur.frame;
  if (v.kind === 'overview') return <OverviewPanel view={step.view as OverviewView} started={c.started} />;
  if (v.kind === 'final') return <FinalPanel view={step.view as FinalView} />;
  switch (c.algoId) {
    case 'des': return <DesViews step={step as AlgoStep<DesView>} frame={frame} />;
    case 'sha1': return <Sha1Views step={step as AlgoStep<Sha1View>} frame={frame} />;
    case 'rsa': return <RsaViews step={step as AlgoStep<RsaView>} frame={frame} />;
    case 'dh': return <DhViews step={step as AlgoStep<DhView>} frame={frame} />;
    case 'rc4': return <Rc4Views step={step as AlgoStep<Rc4View>} frame={frame} />;
    case 'chacha20': return <ChaChaViews step={step as AlgoStep<ChaView>} frame={frame} />;
  }
}

export function Workspace({ c }: { c: Controller }) {
  const str = STR.en;
  const phaseStart = useMemo(() => {
    let acc = 0;
    const starts: number[] = [];
    c.run.steps.forEach((s) => { if (starts.length === s.phase) starts.push(acc); acc += s.frames; });
    while (starts.length < c.run.phases.length) starts.push(acc);
    const span = Math.max(1, c.totalFrames - 1);
    return starts.map((v) => (v / span) * 100);
  }, [c.run, c.totalFrames]);

  const step = c.step;
  const decodedTitle = useCipherText(step.title, c.fx.textScramble && !c.reduce);

  if (c.section === 'keygen') return <div className="fx-section"><KeyGenerator c={c} /></div>;
  if (c.section === 'bench') return <div className="fx-section"><Benchmarks /></div>;
  if (c.section === 'settings') return <div className="fx-section"><SettingsPanel c={c} /></div>;

  const phase = c.run.phases[step.phase].label;
  const pct = Math.round(c.progress * 100);
  return (
    <div key={c.algoId} className="fx-section flex min-h-full flex-col">
      <div className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow !text-a2">{c.algo.name} · {phase}</div>
            <h2 key={`${c.algoId}-${c.cur.step}`} className="fade-up mt-0.5 text-xl font-extrabold tracking-tight">{decodedTitle}</h2>
            {step.sub && <div className="mono mt-0.5 text-[11.5px] text-mute">{step.sub}</div>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {c.started
              ? <>
                <Chip tone="a1">{str.stepOf(c.cur.step + 1, c.run.steps.length)}</Chip>
                {step.frames > 1 && <Chip tone="a4">{str.frameOf(c.cur.frame + 1, step.frames)}</Chip>}
                {c.playing && <Chip tone="a3">{str.autoPlay}</Chip>}
              </>
              : <Chip tone="a4">{str.readyPress}</Chip>}
          </div>
        </div>
        <div className="scrub-wrap mt-3">
          <div className="scrub-track">
            <div className="scrub-fill" style={{ width: `${pct}%` }} />
            {c.run.phases.map((ph, i) => (
              <i key={ph.id} className="scrub-tick" style={{ left: `${phaseStart[i]}%` }} title={`jump to: ${ph.label}`} />
            ))}
          </div>
          <input
            className="scrub" type="range" min={0} max={Math.max(1, c.totalFrames - 1)} value={c.cursor}
            onChange={(e) => c.setCursor(Number(e.target.value))} aria-label="Timeline scrubber"
            title={`${c.cursor + 1} / ${c.totalFrames} frames`}
          />
          <div className="scrub-labels">
            <span>{str.timeline}</span>
            <span className="mono">{c.cursor + 1} / {c.totalFrames} {str.frames}</span>
          </div>
        </div>
      </div>
      <div className="mb-1.5 flex justify-end lg:hidden">
        <span className="mono rounded-full border border-a1/30 bg-a1/10 px-2.5 py-0.5 text-[10px] font-semibold text-a1">
          Swipe diagram ↔
        </span>
      </div>
      <div key={`${c.algoId}-${c.cur.step}`} className={cn('anim-in relative flex-1 overflow-x-auto overflow-y-hidden lg:overflow-hidden', c.finished && 'fx-success-burst rounded-xl')}>
        <div className="step-sweep" />
        <Body c={c} />
      </div>
    </div>
  );
}
