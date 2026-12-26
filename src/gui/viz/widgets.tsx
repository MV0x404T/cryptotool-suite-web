import { useEffect, useRef, useState } from 'react';
import { useAnim } from '../context';
import { cn } from '../context';

const HEX = '0123456789abcdef';
const rnd = (v: string) => v.replace(/[0-9a-f]/gi, () => HEX[Math.floor(Math.random() * 16)]);

/** Value that scrambles quickly and settles (Flip / Counter effect). */
export function FlipValue({ value, className }: { value: string; className?: string }) {
  const { dur } = useAnim();
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current === value) { setShown(value); return; }
    prev.current = value;
    let n = 0;
    const total = Math.max(3, Math.round((dur * 1.2) / 40));
    const id = setInterval(() => {
      n++;
      if (n >= total) { clearInterval(id); setShown(value); } else setShown(rnd(value));
    }, 40);
    return () => clearInterval(id);
  }, [value, dur]);
  return <span key={value} className={cn('flip-in', className)}>{shown}</span>;
}

/** Number counting up/down. */
export function Counter({ value, className }: { value: number; className?: string }) {
  const { dur } = useAnim();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const total = Math.max(60, dur * 1.6);
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / total);
      const e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(a + (value - a) * e);
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, dur]);
  return <span className={className}>{shown.toLocaleString('en-US')}</span>;
}

/** Fast typewriter effect. */
export function Typed({ text, className, perTick = 4 }: { text: string; className?: string; perTick?: number }) {
  const { dur } = useAnim();
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const iv = setInterval(() => setN((v) => (v >= text.length ? v : v + perTick)), Math.max(8, dur / 24));
    return () => clearInterval(iv);
  }, [text, dur, perTick]);
  return <span className={cn(n < text.length && 'cursor-blink', className)}>{text.slice(0, n)}</span>;
}

export function Chip({ children, tone = 'a1', className }: { children: React.ReactNode; tone?: 'a1' | 'a2' | 'a3' | 'a4' | 'a5'; className?: string }) {
  const map = { a1: 'text-a1 border-a1/40 bg-a1/10', a2: 'text-a2 border-a2/40 bg-a2/10', a3: 'text-a3 border-a3/40 bg-a3/10', a4: 'text-a4 border-a4/40 bg-a4/10', a5: 'text-a5 border-a5/40 bg-a5/10' };
  return <span className={cn('inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold', map[tone], className)}>{children}</span>;
}

export function Card({ title, children, className, tone = 'a1' }: { title?: React.ReactNode; children: React.ReactNode; className?: string; tone?: 'a1' | 'a2' | 'a3' | 'a4' | 'a5' }) {
  const bar = { a1: 'bg-a1', a2: 'bg-a2', a3: 'bg-a3', a4: 'bg-a4', a5: 'bg-a5' }[tone];
  return (
    <div className={cn('panel relative overflow-hidden p-4', className)}>
      <div className={cn('absolute inset-y-0 left-0 w-[3px]', bar)} />
      {title && <div className="eyebrow mb-2">{title}</div>}
      {children}
    </div>
  );
}
