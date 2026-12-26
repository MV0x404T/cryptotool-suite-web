import { useEffect, useState } from 'react';
import type { AlgoStep } from '../../algorithms/types';
import type {
  RsaDecView, RsaDView, RsaEncView, RsaEView, RsaKeysView, RsaMergeView, RsaPrimesView, RsaView,
} from '../../algorithms/rsa';
import { cn, useAnim } from '../context';
import { noteEn } from '../i18n-theory';
import { Card, Chip, Counter, FlipValue } from '../viz/widgets';

/* ------------------------------ Modulo ring ------------------------------ */
function ModRing({ shown, n, caption }: { shown: string; n: string; caption: string }) {
  const { dur } = useAnim();
  const ratio = Math.min(1, Math.max(0, Number(shown) / Number(n)));
  const R = 96; const CX = 150; const CY = 128; const C = 2 * Math.PI * R;
  const tr = `${dur * 1.6}ms cubic-bezier(.4,0,.2,1)`;
  return (
    <svg viewBox="0 0 300 262" className="mx-auto block w-full max-w-[320px] select-none">
      <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--line)" strokeWidth={14} />
      <circle
        cx={CX} cy={CY} r={R} fill="none" stroke="var(--a1)" strokeWidth={14} strokeLinecap="round"
        strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} transform={`rotate(-90 ${CX} ${CY})`}
        style={{ transition: `stroke-dashoffset ${tr}`, filter: 'drop-shadow(0 0 6px var(--a1))' }}
      />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2;
        const r1 = R + 12; const r2 = R + (i % 5 === 0 ? 20 : 16);
        return <line key={i} x1={CX + Math.sin(a) * r1} y1={CY - Math.cos(a) * r1} x2={CX + Math.sin(a) * r2} y2={CY - Math.cos(a) * r2} stroke="var(--mute)" strokeOpacity={i % 5 === 0 ? 0.8 : 0.35} />;
      })}
      <g style={{ transform: `rotate(${ratio * 360}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: `transform ${tr}` }}>
        <line x1={CX} y1={CY} x2={CX} y2={CY - R + 8} stroke="var(--a4)" strokeWidth={3} strokeLinecap="round" />
        <circle cx={CX} cy={CY - R} r={9} fill="var(--a4)" style={{ filter: 'drop-shadow(0 0 8px var(--a4))' }} />
      </g>
      <circle cx={CX} cy={CY} r={5} fill="var(--a4)" />
      <text x={CX} y={CY - R - 26} textAnchor="middle" className="svt" style={{ fontSize: 10 }}>0 ≡ n</text>
      <text x={CX} y={CY + 34} textAnchor="middle" className="svt svt-ink svt-b" style={{ fontSize: 20 }}>{shown.length > 12 ? shown.slice(0, 11) + '…' : shown}</text>
      <text x={CX} y={CY + 52} textAnchor="middle" className="svt" style={{ fontSize: 11 }}>mod {n.length > 14 ? n.slice(0, 13) + '…' : n}</text>
      <text x={CX} y={252} textAnchor="middle" className="svt svt-a1" style={{ fontSize: 11 }}>{caption}</text>
    </svg>
  );
}

const Num = ({ label, value, tone = 'a1', className, style }: { label: string; value: string; tone?: 'a1' | 'a2' | 'a3' | 'a4' | 'a5'; className?: string; style?: React.CSSProperties }) => {
  const c = { a1: 'border-a1 text-a1', a2: 'border-a2 text-a2', a3: 'border-a3 text-a3', a4: 'border-a4 text-a4', a5: 'border-a5 text-a5' }[tone];
  return (
    <div className={cn('panel min-w-[110px] border-2 px-5 py-3 text-center shadow-[0_0_24px_-8px_currentColor]', c, className)} style={style}>
      <div className="eyebrow !text-current !normal-case !tracking-wide opacity-80">{label}</div>
      <div className="mono mt-1 break-all text-2xl font-bold">{value}</div>
    </div>
  );
};

/* ------------------------------ key generation ------------------------------ */
function PrimesView({ view }: { view: RsaPrimesView }) {
  const seedNote = noteEn(view.seedNote) ?? view.seedNote;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-6 py-4">
        <Num label="prime p" value={view.p} tone="a1" className="pop" />
        <Num label="prime q" value={view.q} tone="a2" className="pop" style={{ ['--dl' as string]: '250ms' }} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Primality check — p"><div className="mono text-[12.5px] text-a3">✓ {view.pCheck}</div></Card>
        <Card title="Primality check — q" tone="a2"><div className="mono text-[12.5px] text-a3">✓ {view.qCheck}</div></Card>
      </div>
      {view.fromSeed && <p className="text-sm text-a4">⚠ {seedNote}</p>}
    </div>
  );
}

function MergeView({ view, frame }: { view: RsaMergeView; frame: number }) {
  const { dur } = useAnim();
  const f0 = frame === 0;
  const a = f0 ? view.p : view.pm1; const b = f0 ? view.q : view.qm1; const r = f0 ? view.n : view.phi;
  return (
    <div className="space-y-6">
      {!f0 && (
        <div className="flex justify-center"><Chip tone="a4">n = p × q = {view.p} × {view.q} = {view.n}</Chip></div>
      )}
      <div key={frame} className="flex flex-wrap items-center justify-center gap-4 py-6">
        <Num label={f0 ? 'p' : 'p − 1'} value={a} tone="a1" className="merge-l" />
        <span className="fade-up text-4xl font-bold text-a4" style={{ ['--dl' as string]: `${dur * 1.2}ms` }}>×</span>
        <Num label={f0 ? 'q' : 'q − 1'} value={b} tone="a2" className="merge-r" />
        <span className="fade-up text-4xl font-bold text-a4" style={{ ['--dl' as string]: `${dur * 1.6}ms` }}>=</span>
        <Num label={f0 ? 'n  (modulus)' : 'φ(n)  (Euler totient)'} value={r} tone={f0 ? 'a3' : 'a5'} className="pop" style={{ ['--dl' as string]: `${dur * 1.9}ms` }} />
      </div>
    </div>
  );
}

function EView({ view, frame }: { view: RsaEView; frame: number }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-center"><Chip tone="a5">φ(n) = {view.phi}</Chip></div>
      {view.tries.map((t, i) => (
        <div key={i} className={cn('panel mono flex items-center gap-4 p-3 text-[13px] transition-all duration-500', i > frame && 'opacity-0 translate-y-3', i <= frame && 'fade-up', i === frame && t.ok && 'border-a3 shadow-[0_0_22px_-4px_var(--a3)]')}>
          <span className="text-lg font-bold text-a1">e = {t.e}</span>
          <span className="text-mute">gcd(e, φ) = {t.g}</span>
          <span className={t.ok ? 'font-bold text-a3' : 'text-a5'}>{t.why}</span>
          {t.ok && i === frame && <span className="ml-auto rounded-md bg-a3/20 px-2 py-0.5 text-xs font-bold text-a3">chosen ✓</span>}
        </div>
      ))}
    </div>
  );
}

function DView({ view, frame }: { view: RsaDView; frame: number }) {
  const shown = view.rows.slice(0, Math.min(frame + 1, view.rows.length));
  const done = frame >= view.rows.length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-center gap-2"><Chip tone="a4">e = {view.e}</Chip><Chip tone="a5">φ(n) = {view.phi}</Chip><Chip tone="a1">solve: e·d ≡ 1 (mod φ)</Chip></div>
      <div className="panel overflow-x-auto p-3">
        <table className="mono w-full text-[13px]">
          <thead><tr className="text-left text-[10px] uppercase tracking-wider text-mute"><th className="p-1.5">step</th><th>quotient q</th><th>remainder r</th><th>coefficient t</th></tr></thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i} className={cn('fade-up border-t border-line/60', i === shown.length - 1 && !done && 'bg-a1/10 text-a1')}>
                <td className="p-1.5 text-mute">{i}</td><td>{r.q}</td><td>{r.r}</td><td>{r.t}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {done && (
        <div className="pop flex flex-wrap items-center justify-center gap-4">
          <Num label="private exponent d" value={view.d} tone="a3" />
          <Chip tone="a3">{view.check} ✓</Chip>
        </div>
      )}
    </div>
  );
}

function KeysView({ view }: { view: RsaKeysView }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="panel panel-glow pop p-5">
        <div className="mb-2 text-3xl">🔓</div>
        <div className="eyebrow">Public key (share)</div>
        <div className="mono mt-2 space-y-1 text-lg text-a1"><div>e = {view.e}</div><div className="break-all">n = {view.n}</div></div>
      </div>
      <div className="panel panel-glow pop p-5" style={{ ['--dl' as string]: '250ms' }}>
        <div className="mb-2 text-3xl">🔑</div>
        <div className="eyebrow">Private key (secret)</div>
        <div className="mono mt-2 space-y-1 text-lg text-a5"><div className="break-all">d = {view.d}</div><div className="break-all">n = {view.n}</div></div>
      </div>
    </div>
  );
}

/* ------------------------------ encryption ------------------------------ */
function EncView({ view, frame }: { view: RsaEncView; frame: number }) {
  const { dur } = useAnim();
  const t = view.trace[frame];
  const [shown, setShown] = useState(t.sq);
  useEffect(() => {
    setShown(t.sq);
    if (t.mul) {
      const id = setTimeout(() => setShown(t.mul as string), dur * 2);
      return () => clearTimeout(id);
    }
  }, [t, dur]);
  const last = frame === view.trace.length - 1;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="a3">M = {view.m} ('{view.ch}')</Chip>
        <Chip tone="a1">C = M^e mod n = {view.m}^{view.e} mod {view.n}</Chip>
        {last && <span className="pop"><Chip tone="a4">C = {view.c}</Chip></span>}
      </div>
      <div className="mono flex flex-wrap items-center gap-1 text-[13px]">
        <span className="mr-1 text-xs text-mute">e = {view.e} =</span>
        {view.ebits.split('').map((b, i) => (
          <span key={i} className={cn('grid h-7 w-7 place-items-center rounded-md border font-bold transition-all', i < frame ? 'border-a1/40 bg-a1/10 text-a1' : i === frame ? 'scale-110 border-a4 bg-a4/30 text-a4 shadow-[0_0_12px_var(--a4)]' : 'border-line text-mute')}>{b}</span>
        ))}
        <span className="ml-1 text-xs text-mute">₂</span>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[320px_1fr]">
        <div className="panel p-3">
          <ModRing shown={shown} n={view.n} caption={t.mul && shown === t.mul ? 'multiply by M ⇒ remainder' : 'square ⇒ remainder'} />
          <div className="mono mt-1 text-center text-[12px] text-mute">
            exponent prefix k = <Counter value={Number(t.k)} className="text-base font-bold text-a1" /> / {view.e}
          </div>
        </div>
        <div className="panel overflow-x-auto p-3">
          <table className="mono w-full text-[12.5px]">
            <thead><tr className="text-left text-[10px] uppercase tracking-wider text-mute"><th className="p-1.5">#</th><th>bit</th><th>square r² mod n</th><th>× M mod n</th><th>k</th></tr></thead>
            <tbody>
              {view.trace.slice(0, frame + 1).map((r, i) => (
                <tr key={i} className={cn('border-t border-line/60', i === frame ? 'fade-up bg-a1/10 text-a1' : 'text-ink/80')}>
                  <td className="p-1.5 text-mute">{i}</td>
                  <td className={r.bit === '1' ? 'font-bold text-a4' : ''}>{r.bit}</td>
                  <td>{r.sq}</td><td>{r.mul ?? '—'}</td><td>{r.k}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function DecView({ view, frame }: { view: RsaDecView; frame: number }) {
  const row = view.rows[frame];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[320px_1fr]">
      <div className="panel p-3"><ModRing shown={row.m} n={view.n} caption={`C^d mod n → '${row.ch}'`} /></div>
      <div className="panel overflow-x-auto p-3">
        <table className="mono w-full text-[13px]">
          <thead><tr className="text-left text-[10px] uppercase tracking-wider text-mute"><th className="p-1.5">#</th><th>C</th><th>C^d mod n</th><th>char</th><th /></tr></thead>
          <tbody>
            {view.rows.slice(0, frame + 1).map((r, i) => (
              <tr key={i} className={cn('border-t border-line/60', i === frame ? 'fade-up bg-a1/10' : '')}>
                <td className="p-1.5 text-mute">{i + 1}</td><td>{r.c}</td>
                <td className="font-bold text-a3">{i === frame ? <FlipValue value={r.m} /> : r.m}</td>
                <td className="text-a4">'{r.ch}'</td><td className={r.ok ? 'text-a3' : 'text-a5'}>{r.ok ? '✓' : '✗'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RsaViews({ step, frame }: { step: AlgoStep<RsaView>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'primes': return <PrimesView view={v} />;
    case 'merge': return <MergeView view={v} frame={frame} />;
    case 'e': return <EView view={v} frame={frame} />;
    case 'd': return <DView view={v} frame={frame} />;
    case 'keys': return <KeysView view={v} />;
    case 'enc': return <EncView key={step.title} view={v} frame={frame} />;
    case 'dec': return <DecView view={v} frame={frame} />;
    default: return null;
  }
}
