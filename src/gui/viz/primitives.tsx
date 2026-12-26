import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../context';

export type CellState =
  | 'idle' | 'dim' | 'done' | 'active' | 'src' | 'row' | 'col' | 'hot' | 'zero' | 'one'
  | 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'v2' | 'v3' | 'v4';

const CLS: Record<CellState, string> = {
  idle: '', dim: 'bc-dim',
  done: 'bc-tint c1', active: 'bc-strong bc-glow bc-pulse c1', src: 'bc-strong bc-glow bc-pulse c5',
  row: 'bc-strong c4', col: 'bc-strong c1', hot: 'bc-strong bc-glow c4',
  zero: 'bc-tint c3', one: 'bc-strong c5',
  p1: 'bc-strong bc-glow c1', p2: 'bc-strong bc-glow c2', p3: 'bc-strong bc-glow c3', p4: 'bc-strong bc-glow c4', p5: 'bc-strong bc-glow c5',
  v2: 'bc-tint c2', v3: 'bc-tint c3', v4: 'bc-tint c4',
};

export const cv = (o: Record<string, string | number>) => o as CSSProperties;

export interface MoveSpec {
  fx: number;
  fy?: number;
  /** vertical arc height (negative = up) */
  arc?: number;
  delay?: number;
}

export interface CellProps {
  x: number;
  y: number;
  size?: number;
  w?: number;
  h?: number;
  label?: ReactNode;
  state?: CellState;
  fs?: number;
  mv?: MoveSpec;
  pop?: boolean;
  popDelay?: number;
  onEnter?: () => void;
  onLeave?: () => void;
  title?: string;
}

export function Cell({ x, y, size = 22, w, h, label, state = 'idle', fs, mv, pop, popDelay, onEnter, onLeave, title }: CellProps) {
  const W = w ?? size;
  const H = h ?? size;
  let body: ReactNode = (
    <g
      className={cn('bc', CLS[state], pop && 'bc-pop')}
      style={pop ? cv({ animationDelay: `${popDelay ?? 0}ms` }) : undefined}
    >
      <rect width={W} height={H} rx={Math.min(W, H) * 0.22} />
      {label !== undefined && label !== '' && (
        <text x={W / 2} y={H / 2} dy="0.36em" textAnchor="middle" style={fs ? { fontSize: fs } : undefined}>{label}</text>
      )}
    </g>
  );
  if (mv) {
    if (mv.arc) {
      body = (
        <g className="mv-arc" style={cv({ '--ah': `${mv.arc}px`, '--dl': `${mv.delay ?? 0}ms` })}>{body}</g>
      );
    }
    body = (
      <g className="mv" style={cv({ '--fx': `${mv.fx}px`, '--fy': `${mv.fy ?? 0}px`, '--dl': `${mv.delay ?? 0}ms` })}>{body}</g>
    );
  }
  return (
    <g transform={`translate(${x},${y})`} className="cellg" onMouseEnter={onEnter} onMouseLeave={onLeave}>
      {title && <title>{title}</title>}
      {body}
    </g>
  );
}

/* ----------------------------- grid helpers ----------------------------- */
export interface Grid { x: number; y: number; cols: number; cell: number; gap: number }
export const gx = (g: Grid, i: number) => g.x + (i % g.cols) * (g.cell + g.gap);
export const gy = (g: Grid, i: number) => g.y + Math.floor(i / g.cols) * (g.cell + g.gap);
export const gcx = (g: Grid, i: number) => gx(g, i) + g.cell / 2;
export const gcy = (g: Grid, i: number) => gy(g, i) + g.cell / 2;
export const gridW = (g: Grid) => g.cols * (g.cell + g.gap) - g.gap;

export function arcPath(x1: number, y1: number, x2: number, y2: number, lift = 30): string {
  const mx = (x1 + x2) / 2;
  let cy = Math.min(y1, y2) - lift - Math.abs(x2 - x1) * 0.08;
  cy = Math.max(cy, (26 - y1 - y2) / 2);
  return `M${x1},${y1} Q${mx},${cy} ${x2},${y2}`;
}

/* ------------------------------ fly dot (WAAPI) ------------------------------ */
/** Fading motion trail: a couple of ghost copies that lag behind the main dot. */
export function FlyDot({
  from, to, dur, delay = 0, bend = -50, vanish = true, trail = true, children,
}: {
  from: [number, number]; to: [number, number]; dur: number; delay?: number; bend?: number; vanish?: boolean;
  trail?: boolean; children: ReactNode;
}) {
  const layers: [number, number, boolean][] = trail ? [[delay, 0.22, false], [delay + dur * 0.13, 0.5, false], [delay, 1, vanish]] : [[delay, 1, vanish]];
  return (
    <>
      {layers.map(([d, op, v], i) => (
        <TrailLayer key={i} from={from} to={to} dur={dur} delay={d} bend={bend} vanish={v} opacity={op}>{children}</TrailLayer>
      ))}
    </>
  );
}

function TrailLayer({
  from, to, dur, delay, bend, vanish, opacity, children,
}: {
  from: [number, number]; to: [number, number]; dur: number; delay: number; bend: number; vanish: boolean;
  opacity: number; children: ReactNode;
}) {
  const ref = useRef<SVGGElement>(null);
  const [x1, y1] = from;
  const [x2, y2] = to;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') return;
    const cx = (x1 + x2) / 2;
    const cy = Math.min(y1, y2) + bend - Math.abs(x2 - x1) * 0.06;
    const N = 14;
    const kf: Keyframe[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2;
      const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;
      kf.push({ transform: `translate(${x}px, ${y}px)`, opacity: vanish && i === N ? 0 : 1, offset: t });
    }
    const a = el.animate(kf, { duration: Math.max(dur, 30), delay, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    return () => a.cancel();
  }, [x1, y1, x2, y2, dur, delay, bend, vanish]);
  return (
    <g ref={ref} style={{ opacity: 0, pointerEvents: 'none' }}>
      {opacity === 1 ? children : <g opacity={opacity}>{children}</g>}
    </g>
  );
}

/* --------------------------------- svg frame --------------------------------- */
export function Svg({ w, h, children, className }: { w: number; h: number; children: ReactNode; className?: string }) {
  return (
    <div className="svg-scroll">
      <svg viewBox={`0 0 ${w} ${h}`} className={cn('mx-auto block h-auto w-full select-none', className)} style={{ maxWidth: w * 1.2 }}>
        {children}
      </svg>
    </div>
  );
}

export function T({
  x, y, children, cls = '', anchor = 'start', size,
}: { x: number; y: number; children: ReactNode; cls?: string; anchor?: 'start' | 'middle' | 'end'; size?: number }) {
  return (
    <text x={x} y={y} textAnchor={anchor} className={cn('svt', cls)} style={size ? { fontSize: size } : undefined}>{children}</text>
  );
}

export const range = (n: number, from = 0) => Array.from({ length: n }, (_, i) => i + from);
