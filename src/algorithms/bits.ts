// Small bit / byte helpers shared by all algorithms.

export const bytesToBits = (b: ArrayLike<number>): number[] => {
  const o: number[] = [];
  for (let i = 0; i < b.length; i++) for (let k = 7; k >= 0; k--) o.push((b[i] >> k) & 1);
  return o;
};

export const bitsToBytes = (bits: number[]): number[] => {
  const o: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let k = 0; k < 8; k++) v = (v << 1) | (bits[i + k] ?? 0);
    o.push(v);
  }
  return o;
};

export const bitsToStr = (bits: number[]) => bits.join('');

export const bitsToHex = (bits: number[]): string => {
  let s = '';
  for (let i = 0; i < bits.length; i += 4) {
    let v = 0;
    for (let k = 0; k < 4; k++) v = (v << 1) | (bits[i + k] ?? 0);
    s += v.toString(16);
  }
  return s;
};

export const hex2 = (n: number) => (n & 255).toString(16).padStart(2, '0');
export const hex8 = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
export const bin8 = (n: number) => (n & 255).toString(2).padStart(8, '0');
export const bin32 = (n: number) => (n >>> 0).toString(2).padStart(32, '0');

export const bytesToHex = (b: ArrayLike<number>, sep = ''): string =>
  Array.from(b as ArrayLike<number>, (v) => hex2(v)).join(sep);

export const wordsToBits = (w: number[]): number[] => {
  const o: number[] = [];
  for (const x of w) for (let k = 31; k >= 0; k--) o.push((x >>> k) & 1);
  return o;
};

export const numToBits = (n: number, width: number): number[] => {
  const o: number[] = [];
  for (let k = width - 1; k >= 0; k--) o.push((n >>> k) & 1);
  return o;
};

export const permute = (bits: number[], table: number[]): number[] => table.map((t) => bits[t - 1]);
export const xorBits = (a: number[], b: number[]): number[] => a.map((v, i) => v ^ b[i]);

export const utf8 = (s: string): number[] => Array.from(new TextEncoder().encode(s));

export const parseHex = (s: string): number[] => {
  const c = s.replace(/[^0-9a-fA-F]/g, '');
  const even = c.length % 2 ? c + '0' : c;
  const o: number[] = [];
  for (let i = 0; i < even.length; i += 2) o.push(parseInt(even.slice(i, i + 2), 16));
  return o;
};

export const toBase64 = (b: number[]): string => {
  let s = '';
  for (const v of b) s += String.fromCharCode(v);
  return btoa(s);
};

export const printable = (b: number): string => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·');

export const padBytes = (b: number[], len: number): number[] => {
  const o = b.slice(0, len);
  while (o.length < len) o.push(0);
  return o;
};

export const rotl32 = (x: number, n: number): number => ((x << n) | (x >>> (32 - n))) >>> 0;
