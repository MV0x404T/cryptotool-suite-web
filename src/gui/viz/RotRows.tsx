import { Cell, Svg, T } from './primitives';

/**
 * Rotate-left visual: the top row is the input word, the bottom row the rotated result.
 * Every bottom bit flies from its old position; bits that cross the word edge travel in an arc.
 * (A rotate-left by more than n/2 is drawn as the equivalent short rotate-right.)
 */
export function RotRows({
  bits, shift, pitch = 22, labelIn, labelOut, width = 900, left = 0,
}: { bits: number[]; shift: number; pitch?: number; labelIn: string; labelOut: string; width?: number; left?: number }) {
  const n = bits.length;
  const cell = pitch - 3;
  const gap = 58;
  const y1 = 26;
  const y2 = y1 + gap;
  const x0 = left + (width - left - n * pitch) / 2;
  const fs = cell >= 19 ? 11 : 9;
  const short = shift <= n / 2;
  const topWrap = (i: number) => (short ? i < shift : i >= shift);
  const outWrap = (k: number) => (short ? k >= n - shift : k < n - shift);
  return (
    <Svg w={width} h={y2 + cell + 10}>
      <T x={x0} y={14} cls="svt-a1">{labelIn}</T>
      <T x={x0} y={y2 - 8} cls="svt-a2">{labelOut}</T>
      {bits.map((b, i) => (
        <Cell key={`i${i}`} x={x0 + i * pitch} y={y1} size={cell} fs={fs} label={b} state={topWrap(i) ? 'p4' : 'idle'} />
      ))}
      {bits.map((_, k) => {
        const o = (k + shift) % n;
        const wrapped = outWrap(k);
        return (
          <Cell
            key={`o${k}`} x={x0 + k * pitch} y={y2} size={cell} fs={fs} label={bits[o]} state={wrapped ? 'p4' : 'done'}
            mv={{ fx: (o - k) * pitch, fy: -gap, arc: wrapped ? -44 : 0, delay: k * 7 }}
          />
        );
      })}
    </Svg>
  );
}
