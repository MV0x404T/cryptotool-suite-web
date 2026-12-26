import { useMemo, useState } from 'react';
import type { AlgoStep } from '../../algorithms/types';
import { SBOX, SHIFTS } from '../../algorithms/des';
import type {
  DesExpandView, DesPermView, DesSboxView, DesShiftView, DesSplitView, DesSwapView, DesView, DesXorView,
} from '../../algorithms/des';
import { bitsToHex } from '../../algorithms/bits';
import { useAnim, useHover } from '../context';
import { TABLE_LABEL_EN } from '../i18n';
import {
  Cell, FlyDot, Svg, T, arcPath, cv, gcx, gcy, gridW, gx, gy, range,
  type CellState, type Grid,
} from '../viz/primitives';

const W = 900;

/* ===================================================================== */
/*  Permutation (PC-1, PC-2, IP, P, IP^-1)                                */
/* ===================================================================== */
function PermView({ view, frame, frameMs }: { view: DesPermView; frame: number; frameMs: number }) {
  const { dur, speed } = useAnim();
  const hov = useHover();
  const tableLabel = TABLE_LABEL_EN[view.tableLabel] ?? view.tableLabel;
  const [hIn, setHIn] = useState<number | null>(null);
  const [hOut, setHOut] = useState<number | null>(null);

  const n = view.output.length;
  const f = view.burst ? n - 1 : frame;
  const flight = view.burst ? dur * 1.3 : Math.min(dur * 1.3, (frameMs / speed) * 2.4);
  const CELL = 22;
  const GAP = 3;
  const P = CELL + GAP;
  const top = 46;
  const inRows = Math.ceil(view.input.length / view.inCols);
  const outRows = Math.ceil(n / view.outCols);
  const inG: Grid = { x: 34, y: top, cols: view.inCols, cell: CELL, gap: GAP };
  const outG: Grid = { x: W - 34 - (view.outCols * P - GAP), y: top, cols: view.outCols, cell: CELL, gap: GAP };
  const bottom = top + Math.max(inRows, outRows) * P;
  const TW = 38;
  const TH = 21;
  const tCols = view.outCols;
  const tRows = Math.ceil(n / tCols);
  const tx = (W - tCols * TW) / 2;
  const ty = bottom + 38;
  const height = ty + tRows * TH + 14;

  const used = useMemo(() => new Set(view.table.map((t) => t - 1)), [view.table]);
  const doneIn = useMemo(() => new Set(view.table.slice(0, f + 1).map((t) => t - 1)), [view.table, f]);
  const srcOf = (j: number) => view.table[j] - 1;
  const hoverOut = hOut ?? (view.final ? hov.outBit : null);

  const inState = (i: number): CellState => {
    if (hIn === i || (hoverOut !== null && srcOf(hoverOut) === i)) return 'hot';
    if (!view.burst && srcOf(f) === i) return 'src';
    if (!used.has(i)) return 'dim';
    if (doneIn.has(i)) return 'done';
    return 'idle';
  };
  const outState = (j: number): CellState => {
    if (j > f) return 'idle';
    if (hoverOut === j || (hIn !== null && srcOf(j) === hIn)) return 'hot';
    if (!view.burst && j === f) return 'active';
    return 'done';
  };

  const arcs = view.burst ? range(n) : range(f - Math.max(0, f - 5) + 1, Math.max(0, f - 5));
  const links = hIn !== null ? range(n).filter((j) => srcOf(j) === hIn && j <= f) : hoverOut !== null && hoverOut <= f ? [hoverOut] : [];
  const line = (j: number) => arcPath(gcx(inG, srcOf(j)), gcy(inG, srcOf(j)), gcx(outG, j), gcy(outG, j));

  return (
    <Svg w={W} h={height}>
      <T x={inG.x} y={top - 16} cls="svt-a5 svt-b">{view.inLabel}</T>
      <T x={outG.x} y={top - 16} cls="svt-a1 svt-b">{view.outLabel}</T>
      <T x={W / 2} y={ty - 12} anchor="middle" cls="svt-a2 svt-b">{tableLabel}</T>

      {view.input.map((b, i) => (
        <Cell
          key={`i${i}`} x={gx(inG, i)} y={gy(inG, i)} size={CELL} label={b} state={inState(i)} title={`input bit ${i + 1}`}
          onEnter={() => setHIn(i)} onLeave={() => setHIn(null)}
        />
      ))}
      {view.output.map((b, j) => (
        <g key={`o${j}`}>
          <Cell x={gx(outG, j)} y={gy(outG, j)} size={CELL} state="idle" />
          {j <= f && (
            <Cell
              x={gx(outG, j)} y={gy(outG, j)} size={CELL} label={b} state={outState(j)} title={`output bit ${j + 1}`}
              pop={!view.burst && j === f} popDelay={flight * 0.8}
              onEnter={() => { setHOut(j); if (view.final) hov.setOutBit(j); }}
              onLeave={() => { setHOut(null); if (view.final) hov.setOutBit(null); }}
            />
          )}
        </g>
      ))}
      {view.halves && outRows === 8 && (
        <g>
          <line x1={outG.x - 4} x2={outG.x + gridW(outG) + 4} y1={top + 4 * P - GAP / 2} y2={top + 4 * P - GAP / 2} stroke="var(--a4)" strokeDasharray="4 3" opacity=".6" />
          <T x={outG.x + gridW(outG) + 8} y={top + 2 * P + 4} cls="svt-a4 svt-b" size={11}>L</T>
          <T x={outG.x + gridW(outG) + 8} y={top + 6 * P + 4} cls="svt-a4 svt-b" size={11}>R</T>
        </g>
      )}

      {/* curved bit paths */}
      {arcs.map((j) => (
        <path key={`a${j}`} d={line(j)} pathLength={1} className="arc" style={cv({ '--dl': view.burst ? `${j * 16}ms` : '0ms' })} />
      ))}
      {links.map((j) => <path key={`h${j}`} d={line(j)} className="arc-hover" />)}
      {view.burst
        ? range(n).map((j) => (
          <FlyDot key={`d${j}`} from={[gcx(inG, srcOf(j)), gcy(inG, srcOf(j))]} to={[gcx(outG, j), gcy(outG, j)]} dur={flight} delay={j * 16}>
            <circle r={4.5} className="flydot" />
          </FlyDot>
        ))
        : (
          <FlyDot key={`d${f}`} from={[gcx(inG, srcOf(f)), gcy(inG, srcOf(f))]} to={[gcx(outG, f), gcy(outG, f)]} dur={flight}>
            <circle r={5.5} className="flydot" />
          </FlyDot>
        )}

      {/* permutation table */}
      {view.table.map((v, k) => {
        const hot = hoverOut === k || (hIn !== null && v - 1 === hIn);
        const st: CellState = hot ? 'hot' : !view.burst && k === f ? 'active' : k <= f ? 'done' : 'idle';
        return (
          <Cell
            key={`t${k}`} x={tx + (k % tCols) * TW} y={ty + Math.floor(k / tCols) * TH} w={TW - 3} h={TH - 3} fs={10.5}
            label={v} state={st} title={`output ${k + 1} ← input ${v}`}
            onEnter={() => setHOut(k)} onLeave={() => setHOut(null)}
          />
        );
      })}
    </Svg>
  );
}

/* ===================================================================== */
/*  Split into two halves (C0/D0 and L0/R0)                               */
/* ===================================================================== */
function SplitView({ view }: { view: DesSplitView }) {
  const n = view.bits.length;
  const half = n / 2;
  const sp = n === 56 ? 15 : 13.5;
  const xs0 = (W - n * sp) / 2;
  const ys = 44;
  const dp = half === 28 ? 28 : 25;
  const xd0 = (W - half * dp) / 2;
  const yA = 140;
  const yB = 225;
  const A = view.bits.slice(0, half);
  const B = view.bits.slice(half);
  return (
    <Svg w={W} h={290}>
      <T x={xs0} y={ys - 10} cls="svt-a1 svt-b">{view.srcLabel}</T>
      {view.bits.map((_, i) => (
        <Cell key={`s${i}`} x={xs0 + i * sp} y={ys} size={sp - 2} state={i < half ? 'v2' : 'v3'} />
      ))}
      <T x={xd0} y={yA - 10} cls="svt-a2 svt-b">{view.aLabel} = {bitsToHex(A)}</T>
      <T x={xd0} y={yB - 10} cls="svt-a3 svt-b">{view.bLabel} = {bitsToHex(B)}</T>
      {A.map((b, i) => (
        <Cell key={`a${i}`} x={xd0 + i * dp} y={yA} size={dp - 3} label={b} fs={11} state="v2"
          mv={{ fx: xs0 + i * sp - (xd0 + i * dp), fy: ys - yA, delay: i * 14 }} />
      ))}
      {B.map((b, i) => (
        <Cell key={`b${i}`} x={xd0 + i * dp} y={yB} size={dp - 3} label={b} fs={11} state="v3"
          mv={{ fx: xs0 + (half + i) * sp - (xd0 + i * dp), fy: ys - yB, delay: 200 + i * 14 }} />
      ))}
    </Svg>
  );
}

/* ===================================================================== */
/*  Circular left shift of C and D                                        */
/* ===================================================================== */
function ShiftView({ view }: { view: DesShiftView }) {
  const PITCH = 27;
  const CELL = 24;
  const n = 28;
  const x0 = (W - n * PITCH) / 2;
  const reg = (name: string, prev: number[], next: number[], base: number, tone: 'svt-a2' | 'svt-a3') => (
    <g>
      <T x={x0} y={base} cls={`${tone} svt-b`}>{name}{view.round - 1}  →  {name}{view.round} = {bitsToHex(next)}</T>
      {prev.map((b, i) => (
        <Cell key={`p${i}`} x={x0 + i * PITCH} y={base + 10} size={CELL} fs={11} label={b} state={i < view.shift ? 'p4' : 'dim'} />
      ))}
      {next.map((b, k) => {
        const o = (k + view.shift) % n;
        const wrapped = k >= n - view.shift;
        return (
          <Cell
            key={`n${k}`} x={x0 + k * PITCH} y={base + 10 + 42} size={CELL} fs={11} label={b} state={wrapped ? 'p4' : 'done'}
            mv={{ fx: (o - k) * PITCH, fy: 0, arc: wrapped ? -52 : 0, delay: k * 6 }}
          />
        );
      })}
    </g>
  );
  const ty = 262;
  return (
    <Svg w={W} h={330}>
      {reg('C', view.Cprev, view.C, 22, 'svt-a2')}
      {reg('D', view.Dprev, view.D, 138, 'svt-a3')}
      <T x={W / 2} y={ty - 8} anchor="middle" cls="svt-a4 svt-b">Left-shift schedule (bits per round)</T>
      {SHIFTS.map((s, k) => (
        <g key={k}>
          <T x={W / 2 - 8 * 44 + k * 44 + 20} y={ty + 8} anchor="middle" size={10}>K{k + 1}</T>
          <Cell
            x={W / 2 - 8 * 44 + k * 44} y={ty + 14} w={40} h={26} label={s} fs={12}
            state={k + 1 === view.round ? 'active' : k + 1 < view.round ? 'done' : 'idle'}
          />
        </g>
      ))}
    </Svg>
  );
}

/* ===================================================================== */
/*  Expansion E                                                           */
/* ===================================================================== */
function ExpandView({ view }: { view: DesExpandView }) {
  const P = 16;
  const C = 14;
  const GG = 8;
  const G = 6 * P + GG;
  const x0 = (W - (8 * G - GG)) / 2;
  const yTop = 56;
  const yBot = 190;
  const dy = yTop - yBot;
  return (
    <Svg w={W} h={290}>
      <T x={x0} y={yTop - 24} cls="svt-a5 svt-b">R{view.round - 1} (32 bit) — 8 groups of 4</T>
      <T x={x0} y={yBot - 24} cls="svt-a1 svt-b">E(R{view.round - 1}) (48 bit) — 8 groups of 6</T>
      {range(8).map((g) => (
        <g key={g}>
          <T x={x0 + g * G + 3 * P} y={yTop - 6} anchor="middle" size={10}>G{g + 1}</T>
          {range(4).map((q) => {
            const edge = q === 0 || q === 3;
            return <Cell key={q} x={x0 + g * G + (q + 1) * P} y={yTop} size={C} fs={10} label={view.input[g * 4 + q]} state={edge ? 'p4' : 'idle'} />;
          })}
          {range(6).map((c) => {
            const dstX = x0 + g * G + c * P;
            let fx = 0;
            let state: CellState = 'col';
            let delay = g * 55;
            let arc = 0;
            if (c === 0) { // copy of previous group's last bit
              const gp = (g + 7) % 8;
              fx = x0 + gp * G + 4 * P - dstX; state = 'p4'; delay = 450 + g * 55; arc = -46;
            } else if (c === 5) { // copy of next group's first bit
              const gn = (g + 1) % 8;
              fx = x0 + gn * G + 1 * P - dstX; state = 'p4'; delay = 450 + g * 55; arc = -46;
            }
            return (
              <Cell key={`e${c}`} x={dstX} y={yBot} size={C} fs={10} label={view.output[g * 6 + c]} state={state}
                mv={{ fx, fy: dy, arc, delay }} />
            );
          })}
          <T x={x0 + g * G + 3 * P} y={yBot + C + 15} anchor="middle" size={9}>
            {[(g * 4 + 31) % 32 + 1, ...range(4).map((q) => g * 4 + q + 1), (g * 4 + 4) % 32 + 1].join(' ')}
          </T>
        </g>
      ))}
      <T x={W / 2} y={268} anchor="middle" size={11}>
        <tspan className="svt-a4">amber = duplicated edge bits</tspan>  ·  the first and last bit of every 4-bit group are copied to the neighbouring groups
      </T>
    </Svg>
  );
}

/* ===================================================================== */
/*  XOR (row alignment + per-column flash + result pop)                   */
/* ===================================================================== */
function XorView({ view }: { view: DesXorView }) {
  const { dur } = useAnim();
  const n = view.a.length;
  const perLine = n > 32 ? n / 2 : n;
  const segs = n / perLine;
  const GG = 10;
  const ng = perLine / view.group;
  const pitch = Math.min(32, Math.floor((770 - (ng - 1) * GG) / perLine));
  const cell = pitch - 3;
  const x0 = 100;
  const rowH = pitch + 8;
  const segH = rowH * 3 + 34;
  const xOf = (i: number) => x0 + (i % perLine) * pitch + Math.floor((i % perLine) / view.group) * GG;
  const stagger = dur * 0.055;
  const H = 40 + segs * segH + 50 + (view.footer?.length ?? 0) * 18;
  return (
    <Svg w={W} h={H}>
      <T x={W / 2} y={20} anchor="middle" cls="svt-a1 svt-b" size={13}>{view.title}</T>
      {range(segs).map((s) => {
        const y = 44 + s * segH;
        return (
          <g key={s}>
            <T x={8} y={y + cell / 2 + 4} cls="svt-a5 svt-b" size={11}>{view.aLabel}</T>
            <T x={8} y={y + rowH + cell / 2 + 4} cls="svt-a2 svt-b" size={11}>{view.bLabel}</T>
            <text x={x0 - 24} y={y + rowH + cell / 2 + 7} className="svt svt-a4" style={{ fontSize: 20, fontWeight: 700 }}>⊕</text>
            <line x1={x0 - 6} x2={x0 + perLine * pitch + ng * GG} y1={y + 2 * rowH - 2} y2={y + 2 * rowH - 2} stroke="var(--a4)" strokeOpacity=".7" strokeWidth="1.5" />
            <T x={8} y={y + 2 * rowH + 8 + cell / 2 + 4} cls="svt-a3 svt-b" size={11}>{view.rLabel}</T>
            {range(perLine).map((c) => {
              const i = s * perLine + c;
              const delay = i * stagger;
              const r = view.r[i];
              return (
                <g key={c}>
                  <rect x={xOf(i) - 1} y={y - 3} width={pitch - 1} height={2 * rowH + cell + 14} rx={5} className="colflash" style={cv({ '--dl': `${delay}ms` })} />
                  <Cell x={xOf(i)} y={y} size={cell} fs={pitch > 20 ? 11 : 9} label={view.a[i]} state="idle" />
                  <Cell x={xOf(i)} y={y + rowH} size={cell} fs={pitch > 20 ? 11 : 9} label={view.b[i]} state="idle" />
                  <Cell x={xOf(i)} y={y + 2 * rowH + 8} size={cell} fs={pitch > 20 ? 11 : 9} label={r} state={r ? 'one' : 'zero'} pop popDelay={delay + dur * 0.5} />
                </g>
              );
            })}
          </g>
        );
      })}
      <T x={x0} y={44 + segs * segH + 6} cls="svt-a3" size={12}>result = {bitsToHex(view.r)}</T>
      <T x={x0 + 330} y={44 + segs * segH + 6} size={11}><tspan className="svt-a3">0 = bits equal</tspan>   <tspan className="svt-a5">1 = bits differ</tspan></T>
      {view.footer?.map((l, i) => <T key={i} x={x0} y={44 + segs * segH + 30 + i * 18} cls="svt-ink" size={12}>{l}</T>)}
    </Svg>
  );
}

/* ===================================================================== */
/*  S-Box lookup                                                          */
/* ===================================================================== */
function SboxView({ view, frame }: { view: DesSboxView; frame: number }) {
  const { dur } = useAnim();
  const i = frame;
  const g = view.groups[i];
  const P = 16;
  const C = 14;
  const GG = 8;
  const ix0 = 38;
  const iy = 40;
  const TX = 128;
  const TY = 122;
  const CW = 44;
  const CH = 30;
  const OP = 24;
  const OC = 22;
  const ox0 = 38;
  const oy = 334;
  const outX = (gi: number, q: number) => ox0 + gi * (4 * OP + GG) + q * OP;
  const resX = TX + g.col * CW + CW / 2;
  const resY = TY + g.row * CH + CH / 2;
  const tbl = SBOX[i];
  const colBits = g.bits.slice(1, 5).join('');
  return (
    <Svg w={W} h={380}>
      <T x={ix0} y={14} cls="svt-a1 svt-b">E(R) ⊕ K  (48 bit)  → B1 … B8</T>
      {range(8).map((gi) => (
        <g key={gi}>
          <T x={ix0 + gi * (6 * P + GG) + 3 * P} y={iy - 6} anchor="middle" size={10} cls={gi === i ? 'svt-a4 svt-b' : ''}>B{gi + 1}</T>
          {range(6).map((q) => {
            const st: CellState = gi < i ? 'done' : gi === i ? (q === 0 || q === 5 ? 'row' : 'col') : 'idle';
            return <Cell key={q} x={ix0 + gi * (6 * P + GG) + q * P} y={iy} size={C} fs={10} label={view.groups[gi].bits[q]} state={st} />;
          })}
        </g>
      ))}
      <T x={ix0} y={iy + C + 22} size={11}>
        <tspan className="svt-a4 svt-b">row = b1b6 = {g.bits[0]}{g.bits[5]}₂ = {g.row}</tspan>   ·   <tspan className="svt-a1 svt-b">column = b2b3b4b5 = {colBits}₂ = {g.col}</tspan>
      </T>

      {/* the S-box table */}
      <T x={TX - 100} y={TY + 2 * CH + 5} cls="svt-a2 svt-b" size={20}>S{i + 1}</T>
      {range(16).map((c) => (
        <T key={c} x={TX + c * CW + CW / 2} y={TY - 8} anchor="middle" size={10} cls={c === g.col ? 'svt-a1 svt-b' : ''}>{c}</T>
      ))}
      {range(4).map((r) => (
        <T key={r} x={TX - 10} y={TY + r * CH + CH / 2 + 4} anchor="end" size={11} cls={r === g.row ? 'svt-a4 svt-b' : ''}>{r}</T>
      ))}
      {tbl.map((v, k) => (
        <Cell key={k} x={TX + (k % 16) * CW} y={TY + Math.floor(k / 16) * CH} w={CW - 3} h={CH - 3} fs={12} label={v} state="idle" />
      ))}
      <rect key={`bh${i}${view.round}`} x={TX} y={TY + g.row * CH} width={16 * CW - 3} height={CH - 3} rx={6} className="beam-h" style={cv({ '--dl': '0ms' })} />
      <rect key={`bv${i}${view.round}`} x={TX + g.col * CW} y={TY} width={CW - 3} height={4 * CH - 3} rx={6} className="beam-v" style={cv({ '--dl': `${dur * 0.9}ms` })} />
      <rect key={`gl${i}${view.round}`} x={TX + g.col * CW - 1} y={TY + g.row * CH - 1} width={CW - 1} height={CH - 1} rx={6} className="glow-in"
        style={cv({ '--dl': `${dur * 1.7}ms`, fill: 'color-mix(in srgb, var(--a4) 55%, transparent)', stroke: 'var(--a4)', strokeWidth: 2, filter: 'drop-shadow(0 0 8px var(--a4))' })} />
      <T x={TX} y={TY + 4 * CH + 20} size={12}>
        <tspan className="svt-a2 svt-b">S{i + 1}[{g.row}][{g.col}] = {g.val}</tspan> = <tspan className="svt-a3 svt-b">{g.out.join('')}₂</tspan>  → 4 output bits fly to their group
      </T>

      {/* output */}
      <T x={ox0} y={oy - 12} cls="svt-a3 svt-b">S-Box output (32 bit)</T>
      {range(8).map((gi) => (
        <g key={gi}>
          {range(4).map((q) => {
            if (gi < i) return <Cell key={q} x={outX(gi, q)} y={oy} size={OC} fs={11} label={view.groups[gi].out[q]} state="done" />;
            return (
              <g key={q}>
                <Cell x={outX(gi, q)} y={oy} size={OC} state="idle" />
                {gi === i && (
                  <Cell x={outX(gi, q)} y={oy} size={OC} fs={11} label={g.out[q]} state="active" pop popDelay={dur * 3.0 + q * dur * 0.12} />
                )}
              </g>
            );
          })}
        </g>
      ))}
      {g.out.map((b, q) => (
        <FlyDot key={`${view.round}-${i}-${q}`} from={[resX, resY]} to={[outX(i, q) + OC / 2, oy + OC / 2]} dur={dur * 1.1} delay={dur * 2.0 + q * dur * 0.12} bend={-30}>
          <circle r={9} className="flydot" />
          <text textAnchor="middle" dy="0.36em" style={{ fontSize: 11, fontWeight: 700, fill: '#03101a', fontFamily: 'var(--font-mono)' }}>{b}</text>
        </FlyDot>
      ))}
    </Svg>
  );
}

/* ===================================================================== */
/*  Final swap with crossing arcs                                         */
/* ===================================================================== */
function SwapView({ view }: { view: DesSwapView }) {
  const CELL = 17;
  const P = 20;
  const bw = 8 * P;
  const xL = 120;
  const xR = W - 120 - bw;
  const dist = xR - xL;
  const yTop = 60;
  const yBot = 230;
  const box = (bits: number[], x: number, y: number, fx: number, arc: number, label: string, tone: CellState, tcls: string) => (
    <g key={label}>
      <T x={x + bw / 2} y={y - 12} anchor="middle" cls={`${tcls} svt-b`} size={14}>{label}</T>
      <g className="mv" style={cv({ '--fx': `${fx}px`, '--fy': `${yTop - yBot}px` })}>
        <g className="mv-arc" style={cv({ '--ah': `${arc}px` })}>
          {bits.map((b, i) => <Cell key={i} x={x + (i % 8) * P} y={y + Math.floor(i / 8) * P} size={CELL} fs={10} label={b} state={tone} />)}
        </g>
      </g>
    </g>
  );
  return (
    <Svg w={W} h={330}>
      <T x={W / 2} y={24} anchor="middle" cls="svt-ink svt-b" size={13}>After round 16:  L16 | R16   →   R16 | L16</T>
      {/* ghost boxes in the original order */}
      {[[view.L, xL, 'L16', 'svt-a2'], [view.R, xR, 'R16', 'svt-a3']].map(([bits, x, label, cls]) => (
        <g key={label as string} opacity=".4">
          <T x={(x as number) + bw / 2} y={yTop - 12} anchor="middle" cls={`${cls as string} svt-b`} size={14}>{label as string}</T>
          <rect x={(x as number) - 6} y={yTop - 4} width={bw + 8} height={4 * P + 6} rx={8} fill="none" stroke="var(--line)" strokeDasharray="5 4" />
          <T x={(x as number) + bw / 2} y={yTop + 2 * P + 4} anchor="middle" size={13}>{bitsToHex(bits as number[])}</T>
        </g>
      ))}
      {/* swapped boxes (animated) */}
      {box(view.R, xL, yBot, dist, 70, 'R16', 'v3', 'svt-a3')}
      {box(view.L, xR, yBot, -dist, -70, 'L16', 'v2', 'svt-a2')}
      <T x={xL + bw / 2} y={yBot + 4 * P + 18} anchor="middle" size={12}>{bitsToHex(view.R)}</T>
      <T x={xR + bw / 2} y={yBot + 4 * P + 18} anchor="middle" size={12}>{bitsToHex(view.L)}</T>
      <text x={W / 2} y={yBot + 2 * P} textAnchor="middle" className="svt svt-a4" style={{ fontSize: 28 }}>⇄</text>
    </Svg>
  );
}

/* ===================================================================== */
export function DesViews({ step, frame }: { step: AlgoStep<DesView>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'perm': return <PermView view={v} frame={frame} frameMs={step.frameMs} />;
    case 'split': return <SplitView view={v} />;
    case 'shift': return <ShiftView view={v} />;
    case 'expand': return <ExpandView view={v} />;
    case 'xor': return <XorView view={v} />;
    case 'sbox': return <SboxView view={v} frame={frame} />;
    case 'swap': return <SwapView view={v} />;
    default: return null;
  }
}
