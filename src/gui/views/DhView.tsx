import type { AlgoStep } from '../../algorithms/types';
import type {
  DhExchangeView, DhParamsView, DhPowView, DhSecretsView, DhVerifyView, DhView,
} from '../../algorithms/dh';
import { cn, useAnim } from '../context';
import { noteEn } from '../i18n-theory';
import { Card, Chip, Counter, FlipValue } from '../viz/widgets';

/* ------------------------------ Modulo ring ------------------------------ */
function ModRing({ shown, n, caption, tone = 'a1' }: { shown: string; n: string; caption: string; tone?: 'a1' | 'a2' | 'a3' }) {
  const { dur } = useAnim();
  const ratio = Math.min(1, Math.max(0, Number(shown) / Number(n)));
  const R = 94; const CX = 150; const CY = 126; const C = 2 * Math.PI * R;
  const strokeVar = `var(--${tone})`;
  const tr = `${dur * 1.5}ms cubic-bezier(.4,0,.2,1)`;
  return (
    <svg viewBox="0 0 300 260" className="mx-auto block w-full max-w-[300px] select-none">
      <circle cx={CX} cy={CY} r={R} fill="none" stroke="var(--line)" strokeWidth={13} />
      <circle
        cx={CX} cy={CY} r={R} fill="none" stroke={strokeVar} strokeWidth={13} strokeLinecap="round"
        strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} transform={`rotate(-90 ${CX} ${CY})`}
        style={{ transition: `stroke-dashoffset ${tr}`, filter: `drop-shadow(0 0 6px ${strokeVar})` }}
      />
      {Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const r1 = R + 11; const r2 = R + (i % 4 === 0 ? 19 : 15);
        return <line key={i} x1={CX + Math.sin(a) * r1} y1={CY - Math.cos(a) * r1} x2={CX + Math.sin(a) * r2} y2={CY - Math.cos(a) * r2} stroke="var(--mute)" strokeOpacity={i % 4 === 0 ? 0.8 : 0.35} />;
      })}
      <g style={{ transform: `rotate(${ratio * 360}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: `transform ${tr}` }}>
        <line x1={CX} y1={CY} x2={CX} y2={CY - R + 8} stroke="var(--a4)" strokeWidth={3} strokeLinecap="round" />
        <circle cx={CX} cy={CY - R} r={8.5} fill="var(--a4)" style={{ filter: 'drop-shadow(0 0 8px var(--a4))' }} />
      </g>
      <circle cx={CX} cy={CY} r={5} fill="var(--a4)" />
      <text x={CX} y={CY - R - 25} textAnchor="middle" className="svt" style={{ fontSize: 10 }}>0 ≡ p</text>
      <text x={CX} y={CY + 32} textAnchor="middle" className="svt svt-ink svt-b" style={{ fontSize: 20 }}>{shown.length > 12 ? shown.slice(0, 11) + '…' : shown}</text>
      <text x={CX} y={CY + 50} textAnchor="middle" className="svt" style={{ fontSize: 11 }}>mod {n.length > 14 ? n.slice(0, 13) + '…' : n}</text>
      <text x={CX} y={248} textAnchor="middle" className="svt" style={{ fontSize: 11, fill: strokeVar }}>{caption}</text>
    </svg>
  );
}

const Num = ({ label, value, tone = 'a1', sub, className, style }: {
  label: string; value: string; tone?: 'a1' | 'a2' | 'a3' | 'a4' | 'a5'; sub?: string; className?: string; style?: React.CSSProperties;
}) => {
  const c = { a1: 'border-a1 text-a1', a2: 'border-a2 text-a2', a3: 'border-a3 text-a3', a4: 'border-a4 text-a4', a5: 'border-a5 text-a5' }[tone];
  return (
    <div className={cn('panel min-w-[120px] border-2 px-5 py-3 text-center shadow-[0_0_24px_-8px_currentColor]', c, className)} style={style}>
      <div className="eyebrow !text-current !normal-case !tracking-wide opacity-80">{label}</div>
      <div className="mono mt-1 break-all text-2xl font-bold">{value}</div>
      {sub && <div className="mt-0.5 text-[10.5px] text-mute">{sub}</div>}
    </div>
  );
};

/* ------------------------------ Views ------------------------------ */
function ParamsView({ view }: { view: DhParamsView }) {
  const seedNote = noteEn(view.seedNote) ?? view.seedNote;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-6 py-4">
        <Num label="Prime Modulus p" value={view.p} tone="a4" sub="Public" className="pop" />
        <Num label="Generator Base g" value={view.g} tone="a1" sub="Public" className="pop" style={{ ['--dl' as string]: '220ms' }} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Primality Check — p" tone="a4">
          <div className="mono text-[12.5px] text-a3">✓ {view.pCheck.includes('Miller') ? 'Miller–Rabin test ⇒ prime' : `No divisor up to ⌊√${view.p}⌋ ⇒ prime`}</div>
        </Card>
        <Card title="Generator Order — g" tone={view.isPrimitive ? 'a3' : 'a4'}>
          <div className="mono text-[12.5px]">
            {view.gOrder === '—'
              ? 'Large p — order skipped for speed'
              : view.isPrimitive
                ? <span className="text-a3">✓ ord(g) = {view.gOrder} = p − 1 (primitive root)</span>
                : <span className="text-a4">ord(g) = {view.gOrder} (subgroup of order {view.gOrder})</span>}
          </div>
        </Card>
      </div>
      {view.fromSeed && <p className="text-sm text-a4">⚠ {seedNote}</p>}
    </div>
  );
}

function SecretsView({ view }: { view: DhSecretsView }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Alice — Private Secret" tone="a1" className="pop">
          <div className="flex flex-col items-center gap-2 py-3">
            <Num label="Secret a" value={view.a} tone="a1" sub={`2 ≤ a ≤ ${BigInt(view.p) - 2n}`} />
            <Chip tone="a5">Never transmitted</Chip>
          </div>
        </Card>
        <Card title="Bob — Private Secret" tone="a2" className="pop" >
          <div className="flex flex-col items-center gap-2 py-3">
            <Num label="Secret b" value={view.b} tone="a2" sub={`2 ≤ b ≤ ${BigInt(view.p) - 2n}`} />
            <Chip tone="a5">Never transmitted</Chip>
          </div>
        </Card>
      </div>
      <div className="text-center text-[12.5px] text-mute">
        {view.fromPlain
          ? 'Custom (a, b) values read from the Plaintext field.'
          : 'Secrets (a, b) derived deterministically from the Plaintext field. Tip: enter "6,15" in Plaintext to try custom numbers.'}
      </div>
    </div>
  );
}

function PowView({ view, frame }: { view: DhPowView; frame: number }) {
  const row = view.trace[Math.min(frame, view.trace.length - 1)];
  const done = frame >= view.trace.length - 1;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="mono text-[13px] font-bold text-ink">
          <span className={view.tone === 'a1' ? 'text-a1' : view.tone === 'a2' ? 'text-a2' : 'text-a3'}>{view.actor}</span>: {view.resultName} = {view.base}<sup>{view.expName}</sup> mod {view.mod}
        </div>
        <div className="flex items-center gap-2">
          <span className="eyebrow">bits of {view.expName}:</span>
          <div className="flex gap-1">
            {view.ebits.split('').map((bit, i) => (
              <span key={i} className={cn('bc', i < frame ? 'is-ok' : i === frame ? 'is-a' : 'is-dim')}>{bit}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="panel overflow-hidden p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] text-mute">
            <span className="eyebrow">Square-and-Multiply Trace</span>
            <span className="mono">prefix k = <Counter value={Number(row.k)} /> / {view.exp}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-mute">
                  <th className="py-1.5 pr-2">Step</th>
                  <th className="py-1.5 pr-2">Bit</th>
                  <th className="py-1.5 pr-2">Square (mod p)</th>
                  <th className="py-1.5 pr-2">× base (if 1)</th>
                  <th className="py-1.5 pr-2">k</th>
                  <th className="py-1.5 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="mono">
                {view.trace.map((r, i) => (
                  <tr
                    key={i}
                    className={cn(
                      'border-b border-line/40 transition-colors',
                      i === frame && 'bg-a1/15 text-a1 font-bold',
                      i > frame && 'opacity-30',
                    )}
                  >
                    <td className="py-1.5 pr-2 text-mute">{i + 1}</td>
                    <td className="py-1.5 pr-2">{r.bit}</td>
                    <td className="py-1.5 pr-2">{r.sq}</td>
                    <td className="py-1.5 pr-2">{r.mul ?? '—'}</td>
                    <td className="py-1.5 pr-2 text-a4">{r.k}</td>
                    <td className="py-1.5 text-right text-a3">{r.res}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {done && (
            <div className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-a3/40 bg-a3/10 p-2 text-[13px] font-bold text-a3">
              <span>{view.resultName} = <FlipValue value={view.result} /></span>
            </div>
          )}
        </div>
        <div className="panel grid place-items-center p-2">
          <ModRing shown={row.res} n={view.mod} caption={`${view.base}^${row.k} mod ${view.mod}`} tone={view.tone} />
        </div>
      </div>
    </div>
  );
}

function ExchangeView({ view, frame }: { view: DhExchangeView; frame: number }) {
  const { dur } = useAnim();
  const sendingB = frame >= 1;
  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <svg viewBox="0 0 760 280" className="mx-auto block w-full max-w-[760px] select-none">
          <defs>
            <marker id="dh-arr-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: 'var(--a1)' }} />
            </marker>
            <marker id="dh-arr-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: 'var(--a2)' }} />
            </marker>
          </defs>

          {/* Alice */}
          <rect x={24} y={48} width={150} height={110} rx={16} fill="var(--panel2)" stroke="var(--a1)" strokeWidth={2} />
          <text x={99} y={82} textAnchor="middle" className="svt svt-a1 svt-b svt-sans" style={{ fontSize: 16 }}>Alice</text>
          <text x={99} y={108} textAnchor="middle" className="svt svt-ink" style={{ fontSize: 12 }}>Public A = {view.A}</text>
          <text x={99} y={132} textAnchor="middle" className="svt" style={{ fontSize: 10.5, fill: 'var(--a5)' }}>Keeps a secret</text>

          {/* Bob */}
          <rect x={586} y={48} width={150} height={110} rx={16} fill="var(--panel2)" stroke="var(--a2)" strokeWidth={2} />
          <text x={661} y={82} textAnchor="middle" className="svt svt-a2 svt-b svt-sans" style={{ fontSize: 16 }}>Bob</text>
          <text x={661} y={108} textAnchor="middle" className="svt svt-ink" style={{ fontSize: 12 }}>Public B = {view.B}</text>
          <text x={661} y={132} textAnchor="middle" className="svt" style={{ fontSize: 10.5, fill: 'var(--a5)' }}>Keeps b secret</text>

          {/* Channel arrows */}
          <line x1={182} y1={82} x2={576} y2={82} stroke="var(--a1)" strokeWidth={2.5} strokeDasharray="6 4" markerEnd="url(#dh-arr-a)" />
          <g style={{ transition: `opacity ${dur}ms`, opacity: 1 }}>
            <rect x={312} y={56} width={136} height={24} rx={8} fill="var(--bg)" stroke="var(--a1)" strokeWidth={1.5} />
            <text x={380} y={72} textAnchor="middle" className="svt svt-a1 svt-b" style={{ fontSize: 12 }}>A = {view.A}  →</text>
          </g>

          <line x1={578} y1={126} x2={184} y2={126} stroke="var(--a2)" strokeWidth={2.5} strokeDasharray="6 4" markerEnd="url(#dh-arr-b)" style={{ opacity: sendingB ? 1 : 0.25, transition: `opacity ${dur}ms` }} />
          <g style={{ transition: `opacity ${dur}ms`, opacity: sendingB ? 1 : 0.25 }}>
            <rect x={312} y={134} width={136} height={24} rx={8} fill="var(--bg)" stroke="var(--a2)" strokeWidth={1.5} />
            <text x={380} y={150} textAnchor="middle" className="svt svt-a2 svt-b" style={{ fontSize: 12 }}>←  B = {view.B}</text>
          </g>

          {/* Eve eavesdropper */}
          <rect x={250} y={196} width={260} height={68} rx={14} fill="var(--panel)" stroke="var(--a5)" strokeWidth={1.5} strokeDasharray="4 4" />
          <text x={380} y={219} textAnchor="middle" className="svt svt-b svt-sans" style={{ fontSize: 12.5, fill: 'var(--a5)' }}>Eve (Eavesdropper)</text>
          <text x={380} y={238} textAnchor="middle" className="svt svt-ink" style={{ fontSize: 11 }}>
            Sees: p={view.p}, g={view.g}, A={view.A}{sendingB ? `, B=${view.B}` : ''}
          </text>
          <text x={380} y={254} textAnchor="middle" className="svt" style={{ fontSize: 10 }}>Cannot easily find a or b (Discrete Log)</text>
        </svg>
      </div>
    </div>
  );
}

function VerifyView({ view }: { view: DhVerifyView }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-center gap-4 py-4">
        <Num label="Alice: B^a mod p" value={view.sA} tone="a1" sub={`${view.B}^${view.a} mod ${view.p}`} className="pop" />
        <span className={cn('text-4xl font-black', view.ok ? 'text-a3' : 'text-a5')}>{view.ok ? '=' : '≠'}</span>
        <Num label="Bob: A^b mod p" value={view.sB} tone="a2" sub={`${view.A}^${view.b} mod ${view.p}`} className="pop" style={{ ['--dl' as string]: '220ms' }} />
      </div>
      <div className="flex justify-center">
        <Chip tone={view.ok ? 'a3' : 'a5'}>
          {view.ok ? `✓ Shared Secret S = g^(a·b) mod p = ${view.sA}` : '✗ Mismatch'}
        </Chip>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Alice's derivation" tone="a1">
          <div className="mono text-[12px] leading-6 text-ink/90">
            Sₐ = B<sup>a</sup> mod p = (g<sup>b</sup>)<sup>a</sup> mod p = {view.g}<sup>{view.a}·{view.b}</sup> mod {view.p} = <span className="font-bold text-a3">{view.sA}</span>
          </div>
        </Card>
        <Card title="Bob's derivation" tone="a2">
          <div className="mono text-[12px] leading-6 text-ink/90">
            Sᵦ = A<sup>b</sup> mod p = (g<sup>a</sup>)<sup>b</sup> mod p = {view.g}<sup>{view.a}·{view.b}</sup> mod {view.p} = <span className="font-bold text-a3">{view.sB}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function DhViews({ step, frame }: { step: AlgoStep<DhView>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'params': return <ParamsView view={v} />;
    case 'secrets': return <SecretsView view={v} />;
    case 'pow': return <PowView view={v} frame={frame} />;
    case 'exchange': return <ExchangeView view={v} frame={frame} />;
    case 'verify': return <VerifyView view={v} />;
    default: return null;
  }
}
