import type { AlgoStep } from '../../algorithms/types';
import type { Rc4InitView, Rc4KsaView, Rc4PrgaView, Rc4View } from '../../algorithms/rc4';
import { bin8, hex2, printable } from '../../algorithms/bits';
import { useAnim, useHover } from '../context';
import { Cell, FlyDot, Svg, T, cv, range, type CellState } from '../viz/primitives';

const W = 900;
const GX = 24;
const GY = 40;
const PX = 30;
const PY = 24;
const sx = (i: number) => GX + (i % 16) * PX;
const sy = (i: number) => GY + Math.floor(i / 16) * PY;

function Grid256({
  S, stateOf, mvOf, label,
}: { S: ArrayLike<number>; stateOf: (i: number) => CellState; mvOf?: (i: number) => { fx: number; fy: number; arc?: number } | undefined; label: string }) {
  return (
    <g>
      <T x={GX} y={GY - 14} cls="svt-a1 svt-b">{label}</T>
      {range(16).map((c) => <T key={c} x={sx(c) + 14} y={GY - 3} anchor="middle" size={8}>{c.toString(16)}</T>)}
      {range(256).map((i) => {
        const m = mvOf?.(i);
        return (
          <Cell key={i} x={sx(i)} y={sy(i)} w={28} h={22} fs={10} label={hex2(S[i])} state={stateOf(i)} title={`S[${i}] = ${S[i]}`}
            mv={m ? { fx: m.fx, fy: m.fy, arc: m.arc, delay: 0 } : undefined} />
        );
      })}
    </g>
  );
}

const Line = ({ y, children, delay = 0, cls = '' }: { y: number; children: React.ReactNode; delay?: number; cls?: string }) => (
  <g className="glow-in" style={cv({ '--dl': `${delay}ms` })}>
    <T x={540} y={y} cls={cls} size={12.5}>{children}</T>
  </g>
);

/* ------------------------------ KSA init ------------------------------ */
function InitView({ view }: { view: Rc4InitView }) {
  const L = view.keyBytes.length;
  return (
    <Svg w={W} h={440}>
      <T x={GX} y={GY - 14} cls="svt-a1 svt-b">S[i] = i   (i = 0 … 255)</T>
      {range(256).map((i) => (
        <Cell key={i} x={sx(i)} y={sy(i)} w={28} h={22} fs={10} label={hex2(i)} state="done" pop popDelay={i * 3} />
      ))}
      <T x={540} y={56} cls="svt-a2 svt-b" size={13}>Key bytes K  ({L} byte{L > 1 ? 's' : ''})</T>
      {view.keyBytes.slice(0, 16).map((b, k) => <Cell key={k} x={540 + k * 22} y={68} w={20} h={22} fs={9} label={hex2(b)} state="v2" pop popDelay={200 + k * 30} />)}
      {L > 16 && <T x={540 + 16 * 22 + 2} y={84}>…</T>}
      <T x={540} y={126} cls="svt-a4 svt-b" size={13}>Extended key  K[i mod {L}]</T>
      {range(16).map((k) => <Cell key={k} x={540 + k * 22} y={138} w={20} h={22} fs={9} label={hex2(view.keyBytes[k % L])} state="p4" pop popDelay={500 + k * 30} />)}
      <T x={540} y={186} size={12}>… repeated until it covers 256 positions</T>
      <T x={540} y={226} cls="svt-a3" size={12}>j = 0</T>
      <T x={540} y={252} size={12}>for i = 0 … 255:</T>
      <T x={556} y={272} cls="svt-a1" size={12}>j = (j + S[i] + K[i mod {L}]) mod 256</T>
      <T x={556} y={292} cls="svt-a4" size={12}>swap( S[i], S[j] )</T>
    </Svg>
  );
}

/* ------------------------------ KSA ------------------------------ */
function KsaView({ view, frame }: { view: Rc4KsaView; frame: number }) {
  const it = view.its[frame];
  const S = view.snaps[frame];
  const jPrev = frame > 0 ? view.its[frame - 1].j : 0;
  const L = view.keyBytes.length;
  const swapped = it.i !== it.j;
  const stateOf = (i: number): CellState => (i === it.i ? 'p1' : i === it.j ? 'p2' : 'idle');
  const mvOf = (i: number) => {
    if (!swapped) return undefined;
    if (i === it.i) return { fx: sx(it.j) - sx(i), fy: sy(it.j) - sy(i), arc: -22 };
    if (i === it.j) return { fx: sx(it.i) - sx(i), fy: sy(it.i) - sy(i), arc: 22 };
    return undefined;
  };
  return (
    <Svg w={W} h={440}>
      <Grid256 S={S} stateOf={stateOf} mvOf={mvOf} label="S  (256 bytes, hex)" />
      <T x={540} y={56} cls="svt-a1 svt-b" size={13}>KSA — iteration {frame + 1} / 256</T>
      <g key={frame}>
        <Line y={86} cls="svt-a1 svt-b">i = {it.i}</Line>
        <Line y={106} delay={60}>K[i mod {L}] = K[{it.i % L}] = {it.ki}</Line>
        <Line y={138} delay={120}>j = (j + S[i] + K[i mod {L}]) mod 256</Line>
        <Line y={158} delay={180} cls="svt-a2 svt-b">  = ({jPrev} + {it.si} + {it.ki}) mod 256 = {it.j}</Line>
        <Line y={190} delay={260} cls="svt-a4 svt-b">swap( S[{it.i}] , S[{it.j}] ){swapped ? '' : '   (same cell)'}</Line>
        <Line y={210} delay={320}>S[{it.i}] = {it.sj}   ,   S[{it.j}] = {it.si}</Line>
      </g>
      <T x={540} y={256} cls="svt-b" size={12}>Key array K</T>
      {view.keyBytes.slice(0, 16).map((b, k) => (
        <Cell key={k} x={540 + k * 22} y={266} w={20} h={22} fs={9} label={hex2(b)} state={k === it.i % L ? 'p4' : 'v2'} />
      ))}
      <rect x={540} y={310} width={12} height={12} rx={3} style={{ fill: 'var(--a1)' }} /><T x={558} y={320} size={11}>pointer i</T>
      <rect x={640} y={310} width={12} height={12} rx={3} style={{ fill: 'var(--a2)' }} /><T x={658} y={320} size={11}>pointer j</T>
      <T x={540} y={350} size={11}>Swapped cells slide into each other's place.</T>
    </Svg>
  );
}

/* ------------------------------ PRGA ------------------------------ */
function PrgaView({ view, frame }: { view: Rc4PrgaView; frame: number }) {
  const { dur } = useAnim();
  const hov = useHover();
  const r = view.rows[frame];
  const S = view.snaps[frame];
  const n = view.plain.length;
  const swapped = r.i !== r.j;
  const stateOf = (i: number): CellState => (i === r.t ? 'p4' : i === r.i ? 'p1' : i === r.j ? 'p2' : 'idle');
  const mvOf = (i: number) => {
    if (!swapped) return undefined;
    if (i === r.i) return { fx: sx(r.j) - sx(i), fy: sy(r.j) - sy(i), arc: -22 };
    if (i === r.j) return { fx: sx(r.i) - sx(i), fy: sy(r.i) - sy(i), arc: 22 };
    return undefined;
  };
  const COLS = 10;
  const CW = 76;
  const start = Math.max(0, Math.min(frame - (COLS - 2), n - COLS));
  const cols = range(Math.min(COLS, n - start), start);
  const sx0 = 64;
  const yP = 456; const yK = 494; const yC = 532;
  const colX = (c: number) => sx0 + (c - start) * CW;
  const hovCol = hov.outBit === null ? -1 : Math.floor(hov.outBit / 8);
  const p = view.plain[frame];
  const k = r.k;
  const c = view.cipher[frame];
  const kFrom: [number, number] = [sx(r.t) + 14, sy(r.t) + 11];
  const kTo: [number, number] = [colX(frame) + CW / 2 - 3, yK + 16];
  return (
    <Svg w={W} h={590}>
      <Grid256 S={S} stateOf={stateOf} mvOf={mvOf} label="S  (after swap)" />
      <T x={540} y={56} cls="svt-a1 svt-b" size={13}>PRGA — byte {frame + 1} / {n}</T>
      <g key={frame}>
        <Line y={86}>i = (i + 1) mod 256 = <tspan className="svt-a1 svt-b">{r.i}</tspan></Line>
        <Line y={106} delay={60}>j = (j + S[i]) mod 256 = <tspan className="svt-a2 svt-b">{r.j}</tspan></Line>
        <Line y={136} delay={140} cls="svt-a4 svt-b">swap( S[{r.i}] , S[{r.j}] )</Line>
        <Line y={166} delay={220}>t = (S[i] + S[j]) mod 256</Line>
        <Line y={184} delay={240}>  = ({r.sj} + {r.si}) mod 256 = <tspan className="svt-a4 svt-b">{r.t}</tspan></Line>
        <Line y={214} delay={300} cls="svt-a4 svt-b">K = S[{r.t}] = {k}  (0x{hex2(k)})</Line>
        <Line y={244} delay={dur * 2.4} cls="svt-a3 svt-b">C = P ⊕ K = 0x{hex2(p)} ⊕ 0x{hex2(k)} = 0x{hex2(c)}</Line>
        <Line y={264} delay={dur * 2.4}>{bin8(p)} ⊕ {bin8(k)} = {bin8(c)}</Line>
      </g>
      <rect x={540} y={298} width={12} height={12} rx={3} style={{ fill: 'var(--a1)' }} /><T x={558} y={308} size={11}>i</T>
      <rect x={582} y={298} width={12} height={12} rx={3} style={{ fill: 'var(--a2)' }} /><T x={600} y={308} size={11}>j</T>
      <rect x={624} y={298} width={12} height={12} rx={3} style={{ fill: 'var(--a4)' }} /><T x={642} y={308} size={11}>t → keystream byte</T>

      {/* XOR strip */}
      <line x1={14} x2={W - 14} y1={yP - 24} y2={yP - 24} stroke="var(--line)" />
      <T x={8} y={yP + 20} cls="svt-a5 svt-b">P</T>
      <T x={8} y={yK + 20} cls="svt-a4 svt-b">K</T>
      <text x={8} y={yC + 20} className="svt svt-a3 svt-b">C</text>
      <T x={26} y={yK + 20} cls="svt-a4" size={16}>⊕</T>
      {cols.map((ci) => {
        const x = colX(ci);
        const cur = ci === frame;
        const done = ci < frame;
        return (
          <g key={ci}>
            {(hovCol === ci) && <rect x={x - 3} y={yP - 6} width={CW - 4} height={yC - yP + 44} rx={8} fill="none" stroke="var(--a4)" strokeWidth={2} />}
            {cur && <rect x={x - 3} y={yP - 6} width={CW - 4} height={yC - yP + 44} rx={8} className="colflash" style={cv({ '--dl': `${dur * 2.4}ms` })} />}
            <Cell x={x} y={yP} w={CW - 10} h={32} fs={11} label={`${hex2(view.plain[ci])} '${printable(view.plain[ci])}'`} state={cur ? 'p5' : 'v4'} />
            {(done || cur) && (
              <Cell x={x} y={yK} w={CW - 10} h={32} fs={11} label={hex2(view.rows[ci].k)} state={cur ? 'p4' : 'v4'} pop={cur} popDelay={dur * 2.1} />
            )}
            {(done || cur) && (
              <Cell x={x} y={yC} w={CW - 10} h={32} fs={11} label={hex2(view.cipher[ci])} state={cur ? 'p3' : 'v3'} pop={cur} popDelay={dur * 2.7} />
            )}
          </g>
        );
      })}
      <FlyDot key={`k${frame}`} from={kFrom} to={kTo} dur={dur * 1.2} delay={dur * 0.9} bend={-30}>
        <circle r={11} className="flydot" style={{ fill: 'var(--a4)' }} />
        <text textAnchor="middle" dy="0.36em" style={{ fontSize: 9, fontWeight: 700, fill: '#03101a', fontFamily: 'var(--font-mono)' }}>{hex2(k)}</text>
      </FlyDot>
    </Svg>
  );
}

export function Rc4Views({ step, frame }: { step: AlgoStep<Rc4View>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'ksa-init': return <InitView view={v} />;
    case 'ksa': return <KsaView view={v} frame={frame} />;
    case 'prga': return <PrgaView view={v} frame={frame} />;
    default: return null;
  }
}
