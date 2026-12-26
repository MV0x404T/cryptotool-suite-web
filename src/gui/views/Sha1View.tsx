import type { AlgoStep } from '../../algorithms/types';
import type { Sha1AddView, Sha1PaddingView, Sha1RoundView, Sha1ScheduleView, Sha1View, Sha1WordsView } from '../../algorithms/sha1';
import { bin8, bin32, hex2, hex8, numToBits } from '../../algorithms/bits';
import { cn } from '../context';
import { RotRows } from '../viz/RotRows';
import { Card, Chip, FlipValue, Typed } from '../viz/widgets';

/* ------------------------------ padding ------------------------------ */
function PaddingView({ view, frame }: { view: Sha1PaddingView; frame: number }) {
  const m = view.msg.length;
  const zeros = Math.max(0, 55 - m);
  const segs = [
    { name: 'Message', note: `${m * 8} bit`, bytes: view.padded.slice(0, m), cls: 'text-a1', chip: 'a1' as const },
    { name: "Append '1'", note: '0x80', bytes: [0x80], cls: 'text-a4', chip: 'a4' as const },
    { name: 'Zeros', note: `${zeros * 8 + 7} bit`, bytes: view.padded.slice(m + 1, 56), cls: 'text-mute', chip: 'a2' as const },
    { name: 'Length', note: `64 bit = ${view.bitLen}`, bytes: view.padded.slice(56), cls: 'text-a5', chip: 'a5' as const },
  ];
  const revealedBytes = segs.slice(0, frame + 1).reduce((a, s) => a + s.bytes.length, 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {segs.map((s, i) => (
          <span key={s.name} className={cn('transition-opacity duration-500', i > frame && 'opacity-25')}>
            <Chip tone={s.chip}>{s.name} · {s.note}</Chip>
          </span>
        ))}
        <Chip tone="a3">{m * 8} + 1 + {zeros * 8 + 7} + 64 = 512</Chip>
      </div>
      <Card title="512-bit block (binary, 8-bit groups)">
        <div className="mono min-h-[210px] text-[11.5px] leading-6">
          {segs.map((s, i) => {
            if (i > frame || s.bytes.length === 0) return null;
            const txt = s.bytes.map(bin8).join(' ');
            return i === frame
              ? <Typed key={`${i}-${frame}`} text={txt + ' '} className={s.cls} perTick={5} />
              : <span key={i} className={s.cls}>{txt + ' '}</span>;
          })}
        </div>
      </Card>
      <Card title="Resulting 16 words (hex)" tone="a2">
        <div className="mono grid grid-cols-2 gap-1.5 text-[12px] sm:grid-cols-4 xl:grid-cols-8">
          {Array.from({ length: 16 }, (_, w) => {
            const have = (w + 1) * 4 <= revealedBytes;
            const hex = view.padded.slice(w * 4, w * 4 + 4).map(hex2).join('');
            return (
              <div key={w} className={cn('rounded-md border px-2 py-1 transition-all duration-500', have ? 'border-a2/40 bg-a2/10 text-ink' : 'border-line text-mute/30')}>
                <span className="mr-1.5 text-[10px] text-mute">W{w}</span>{have ? hex : '········'}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------ words ------------------------------ */
function WordsView({ view }: { view: Sha1WordsView }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {view.W.map((w, i) => (
        <div key={i} className="panel fade-up p-3" style={{ ['--dl' as string]: `${i * 45}ms` }}>
          <div className="eyebrow mb-1">W{i}</div>
          <div className="mono flex gap-[3px] text-[15px] font-semibold">
            {hex8(w).match(/../g)!.map((b, k) => (
              <span key={k} className={k % 2 ? 'text-a2' : 'text-a1'}>{b}</span>
            ))}
          </div>
          <div className="mono mt-1 truncate text-[9.5px] text-mute">{bin32(w).replace(/(.{8})/g, '$1 ')}</div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ schedule ------------------------------ */
function ScheduleView({ view, frame }: { view: Sha1ScheduleView; frame: number }) {
  const t = 16 + frame;
  const src = [t - 3, t - 8, t - 14, t - 16];
  const x = (view.W[t - 3] ^ view.W[t - 8] ^ view.W[t - 14] ^ view.W[t - 16]) >>> 0;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-8 xl:grid-cols-10">
        {view.W.map((w, i) => {
          const isSrc = src.includes(i);
          const cls = i === t ? 'border-a1 bg-a1/25 shadow-[0_0_14px_var(--a1)] scale-[1.06]' : isSrc ? 'border-a4 bg-a4/15' : i < t ? 'border-line bg-panel2/60' : 'border-line/40 opacity-30';
          return (
            <div key={i} className={cn('rounded-md border px-1.5 py-1 text-center transition-all duration-300', cls)}>
              <div className="text-[9px] font-bold text-mute">W{i}</div>
              <div className={cn('mono text-[11px]', i === t ? 'text-a1' : isSrc ? 'text-a4' : 'text-ink/80')}>{i <= t ? hex8(w) : '········'}</div>
            </div>
          );
        })}
      </div>
      <Card title={`W${t} = ROTL¹( W${t - 3} ⊕ W${t - 8} ⊕ W${t - 14} ⊕ W${t - 16} )`} tone="a4">
        <div className="mono mb-2 flex flex-wrap items-center gap-1.5 text-[12px]">
          {src.map((i, k) => (
            <span key={i} className="flex items-center gap-1.5">
              {k > 0 && <span className="text-a4">⊕</span>}
              <Chip tone="a4">W{i} = {hex8(view.W[i])}</Chip>
            </span>
          ))}
          <span className="text-mute">=</span><Chip tone="a2">{hex8(x)}</Chip>
          <span className="text-mute">→ ROTL¹ →</span><Chip tone="a1">{hex8(view.W[t])}</Chip>
        </div>
        <RotRows key={t} bits={numToBits(x, 32)} shift={1} pitch={24} labelIn="x = W[t-3] ⊕ W[t-8] ⊕ W[t-14] ⊕ W[t-16]" labelOut={`W${t} = ROTL¹(x)`} />
      </Card>
    </div>
  );
}

/* ------------------------------ round ------------------------------ */
const REG = ['A', 'B', 'C', 'D', 'E'];
const REGCLS = ['text-a1 border-a1/50', 'text-a2 border-a2/50', 'text-a3 border-a3/50', 'text-a4 border-a4/50', 'text-a5 border-a5/50'];

function RoundView({ view, frame }: { view: Sha1RoundView; frame: number }) {
  const regs = frame >= 2 ? view.after : view.before;
  const [a, b, c, d, e] = view.before;
  const lines: [string, number, string][] = [['B', b, 'text-a2'], ['C', c, 'text-a3'], ['D', d, 'text-a4'], ['f', view.f, 'text-a1']];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {regs.map((v, i) => (
          <div key={i} className={cn('panel relative p-2.5 text-center transition-all', REGCLS[i], frame >= 2 && 'shadow-[0_0_18px_-4px_currentColor]')}>
            <div className="text-xs font-bold">{REG[i]}</div>
            <div className="mono mt-1 text-[12px] font-semibold text-ink sm:text-[14px]"><FlipValue value={hex8(v)} /></div>
            <div className="mt-1 text-[9px] uppercase tracking-wider text-mute">{frame >= 2 ? `after round ${view.t}` : `before round ${view.t}`}</div>
          </div>
        ))}
      </div>

      <Card title={`① f(B,C,D) = ${view.fname}`} tone="a1">
        <div className="mono space-y-0.5 text-[12px]">
          {lines.map(([n, v, cls]) => (
            <div key={n} className={cn('fade-up flex gap-3', n === 'f' && 'mt-1 border-t border-line pt-1')}>
              <span className={cn('w-4 font-bold', cls)}>{n}</span>
              <span className={cls}>{bin32(v).replace(/(.{8})(?=.)/g, '$1 ')}</span>
              <span className="text-mute">{hex8(v)}</span>
            </div>
          ))}
        </div>
      </Card>

      {frame >= 1 && (
        <Card title="② TEMP = ROTL⁵(A) + f + E + K + W[t]   (mod 2³²)" tone="a4">
          <div className="fade-up mono mb-2 flex flex-wrap items-center gap-1.5 text-[12px]">
            <Chip tone="a1">ROTL⁵(A) = {hex8(view.rot5)}</Chip><span className="text-a4">+</span>
            <Chip tone="a1">f = {hex8(view.f)}</Chip><span className="text-a4">+</span>
            <Chip tone="a5">E = {hex8(e)}</Chip><span className="text-a4">+</span>
            <Chip tone="a2">K = {hex8(view.k)}</Chip><span className="text-a4">+</span>
            <Chip tone="a3">W{view.t} = {hex8(view.w)}</Chip><span className="text-mute">=</span>
            <Chip tone="a4">TEMP = {hex8(view.temp)}</Chip>
          </div>
          <RotRows key={`r5-${view.t}`} bits={numToBits(a, 32)} shift={5} pitch={22} labelIn={`A = ${hex8(a)}`} labelOut={`ROTL⁵(A) = ${hex8(view.rot5)}`} />
        </Card>
      )}

      {frame >= 2 && (
        <Card title="③ Update:  A←TEMP   B←A   C←ROTL³⁰(B)   D←C   E←D" tone="a2">
          <RotRows key={`r30-${view.t}`} bits={numToBits(b, 32)} shift={30} pitch={22} labelIn={`B = ${hex8(b)}`} labelOut={`C' = ROTL³⁰(B) = ${hex8(view.rot30)}`} />
        </Card>
      )}
    </div>
  );
}

/* ------------------------------ add ------------------------------ */
function AddView({ view, frame }: { view: Sha1AddView; frame: number }) {
  return (
    <div className="space-y-2.5">
      {view.H.map((h, i) => (
        <div key={i} className={cn('panel mono flex flex-wrap items-center gap-2 p-3 text-[13px] transition-all duration-500', i > frame && 'opacity-20', i === frame && 'border-a1 shadow-[0_0_18px_-4px_var(--a1)]')}>
          <span className="w-8 text-xs font-bold text-a4">H{i}</span>
          <Chip tone="a2">{hex8(view.H0[i])}</Chip><span className="text-a4">+</span>
          <Chip tone="a1">{REG[i]} = {hex8(view.regs[i])}</Chip><span className="text-mute">=</span>
          <span className="text-[15px] font-bold text-a3">{i <= frame ? <FlipValue value={hex8(h)} /> : '········'}</span>
          <span className="text-[10px] text-mute">(mod 2³²)</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ dispatcher ------------------------------ */
export function Sha1Views({ step, frame }: { step: AlgoStep<Sha1View>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'padding': return <PaddingView view={v} frame={frame} />;
    case 'words': return <WordsView view={v} />;
    case 'schedule': return <ScheduleView view={v} frame={frame} />;
    case 'round': return <RoundView view={v} frame={frame} />;
    case 'add': return <AddView view={v} frame={frame} />;
    default: return null;
  }
}
