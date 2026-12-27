import { useEffect, useMemo, useRef } from 'react';
import { ALGORITHMS } from '../algorithms';
import { cn } from './context';
import { useSlidingPill } from './effects';
import { STR } from './i18n';
import { Icon } from './Icon';
import type { Controller, Section } from './useController';

const UTILS: { id: Section; key: 'keyGenerator' | 'benchmarks' | 'settings'; icon: string }[] = [
  { id: 'keygen', key: 'keyGenerator', icon: 'keygen' },
  { id: 'bench', key: 'benchmarks', icon: 'bench' },
  { id: 'settings', key: 'settings', icon: 'settings' },
];

export function Sidebar({ c }: { c: Controller }) {
  const s = STR.en;
  const { run, pos } = c;
  const ranges = useMemo(() => {
    const r = run.phases.map(() => ({ first: -1, count: 0 }));
    run.steps.forEach((s, i) => { if (r[s.phase].first < 0) r[s.phase].first = i; r[s.phase].count++; });
    return r;
  }, [run]);
  const curPhase = pos ? run.steps[pos.step].phase : -1;
  const fraction = (p: number) => {
    if (!pos) return 0;
    if (c.finished || p < curPhase) return 1;
    if (p > curPhase) return 0;
    const r = ranges[p];
    const s = run.steps[pos.step];
    return Math.min(1, (pos.step - r.first + (pos.frame + 1) / s.frames) / r.count);
  };
  const activeRef = useRef<HTMLButtonElement>(null);
  const algoNavRef = useRef<HTMLElement>(null);
  const pill = useSlidingPill(algoNavRef, c.section === 'algo' ? c.algoId : null, c.fx.slidingPill && !c.reduce);
  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [curPhase]);

  if (!c.layout.sidebar.visible) return null;

  return (
    <aside
      className="relative z-20 flex w-full shrink-0 flex-col border-b border-line bg-panel/60 backdrop-blur-md lg:h-full lg:w-[258px] lg:border-b-0 lg:border-r"
      style={{ zoom: c.layout.sidebar.scale }}
    >
      <div className="flex items-center gap-3 px-4 pb-3 pt-4">
        <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-a1 to-a2 text-[#03101a] shadow-[0_0_22px_-2px_var(--a1)]">
          <Icon name="shield" size={22} />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-extrabold tracking-tight">CryptoTool <span className="text-a1">Suite</span></div>
          <div className="text-[10px] font-medium text-mute">{s.tagline}</div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="eyebrow px-2 pb-1.5 pt-2">{s.algorithms}</div>
        <nav ref={algoNavRef} className="relative flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
          {pill.ready && (
            <span
              className="fx-pill"
              aria-hidden="true"
              style={{
                width: pill.w,
                height: pill.h,
                transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
              }}
            />
          )}
          {ALGORITHMS.map((a) => {
            const on = c.section === 'algo' && c.algoId === a.id;
            return (
              <button
                key={a.id}
                data-pill-active={on ? '1' : undefined}
                onClick={() => c.selectAlgo(a.id)}
                className={cn(
                  'fx-tilt group relative z-[1] flex shrink-0 items-center gap-3 overflow-hidden rounded-xl border px-3 py-2 text-left transition-all lg:w-full',
                  on
                    ? pill.ready
                      ? 'border-transparent'
                      : 'border-a1/60 bg-a1/10 shadow-[0_0_20px_-8px_var(--a1)]'
                    : 'border-transparent hover:border-line hover:bg-panel2/70',
                )}
              >
                {on && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-a1 shadow-[0_0_10px_var(--a1)]" />}
                <span className={cn('grid h-8 w-8 flex-none place-items-center rounded-lg border transition-colors', on ? 'border-a1 bg-a1/20 text-a1' : 'border-line bg-panel2 text-mute group-hover:text-a1')}>
                  <Icon name={a.id} size={16} />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className={cn('block text-[13px] font-bold', on ? 'text-a1' : 'text-ink')}>{a.name}</span>
                  <span className="block truncate text-[10px] text-mute">{a.kind}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block">
        <div className="eyebrow flex items-center justify-between px-2 pb-2 pt-5">
          <span>{s.workflow}</span>
          {pos && <span className="mono text-[10px] text-a1">{Math.round(c.progress * 100)}%</span>}
        </div>
        <ol className="px-1">
          {run.phases.map((ph, i) => {
            const f = fraction(i);
            const state = c.finished || (pos && i < curPhase) ? 'done' : i === curPhase ? 'active' : 'todo';
            return (
              <li key={ph.id} className="relative pb-4 last:pb-1">
                {i < run.phases.length - 1 && (
                  <div className="step-line"><i style={{ height: `${state === 'done' ? 100 : state === 'active' ? f * 100 : 0}%` }} /></div>
                )}
                <button
                  ref={state === 'active' ? activeRef : undefined}
                  onClick={() => c.jumpToPhase(i)}
                  className="relative flex w-full items-start gap-3 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-panel2/60"
                >
                  <span className={cn('step-dot', state === 'done' && 'done', state === 'active' && 'active')}>
                    {state === 'done' ? <Icon name="check" size={13} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5 leading-tight">
                    <span className={cn('block text-[12.5px] font-semibold transition-colors', state === 'active' ? 'text-a1' : state === 'done' ? 'text-ink' : 'text-mute')}>{ph.label}</span>
                    {state === 'active' && (
                      <>
                        <span className="fade-up mt-0.5 block truncate text-[10px] text-mute">{run.steps[pos!.step].sub ?? run.steps[pos!.step].title}</span>
                        <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-line"><i className="progress-fill block h-full" style={{ width: `${f * 100}%` }} /></span>
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        </div>

        <div className="eyebrow px-2 pb-1.5 pt-4">{s.utilities}</div>
        <nav className="flex gap-2 overflow-x-auto lg:block lg:space-y-1 lg:overflow-visible">
          {UTILS.map((u) => {
            const on = c.section === u.id;
            return (
              <button
                key={u.id} onClick={() => { c.setSection(u.id); c.pause(); }}
                className={cn('flex shrink-0 items-center gap-3 rounded-xl border px-3 py-2 text-left text-[13px] font-semibold transition-all lg:w-full', on ? 'border-a2/60 bg-a2/10 text-a2' : 'border-transparent text-ink/85 hover:border-line hover:bg-panel2/70')}
              >
                <Icon name={u.icon} size={16} className={on ? 'text-a2' : 'text-mute'} />{s[u.key]}
              </button>
            );
          })}
        </nav>

        <div className="mt-5 hidden rounded-xl border border-line bg-bg/50 p-3 lg:block">
          <div className="eyebrow mb-1.5">{s.shortcuts}</div>
          <div className="mono flex flex-wrap gap-1.5 text-[10.5px] text-mute">
            <kbd className="rounded border border-line px-1.5 py-0.5 text-a1">→</kbd> {s.scNext}
            <kbd className="rounded border border-line px-1.5 py-0.5 text-a1">Space</kbd> {s.scPlay}
            <kbd className="rounded border border-line px-1.5 py-0.5 text-a1">drag</kbd> {s.scScrub}
          </div>
        </div>
      </div>
    </aside>
  );
}
