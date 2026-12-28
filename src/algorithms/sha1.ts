// SHA-1 — pure algorithm logic with per-step data.
import type { AlgoRun, AlgoStep, FinalView, FlowNode, OverviewView, Phase, Preview } from './types';
import { bytesToHex, hex8, rotl32, toBase64, wordsToBits, bitsToStr } from './bits';

export const SHA1_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'padding', label: 'Padding' },
  { id: 'schedule', label: 'Message Schedule' },
  { id: 'r0', label: 'Rounds 0–19 (Ch)' },
  { id: 'r1', label: 'Rounds 20–39 (Parity)' },
  { id: 'r2', label: 'Rounds 40–59 (Maj)' },
  { id: 'r3', label: 'Rounds 60–79 (Parity)' },
  { id: 'final', label: 'Final Digest' },
];

export const H_INIT = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
export const KS = [0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xca62c1d6];
const FNAMES = ['Ch (B∧C)∨(¬B∧D)', 'Parity B⊕C⊕D', 'Maj (B∧C)∨(B∧D)∨(C∧D)', 'Parity B⊕C⊕D'];

export interface Sha1PaddingView { kind: 'padding'; msg: number[]; padded: number[]; bitLen: number }
export interface Sha1WordsView { kind: 'words'; W: number[] }
export interface Sha1ScheduleView { kind: 'schedule'; W: number[] }
export interface Sha1RoundView {
  kind: 'round'; t: number; stage: number; fname: string; k: number; w: number;
  before: number[]; after: number[]; f: number; rot5: number; rot30: number; temp: number;
}
export interface Sha1AddView { kind: 'add'; H0: number[]; regs: number[]; H: number[] }
export type Sha1View = OverviewView | FinalView | Sha1PaddingView | Sha1WordsView | Sha1ScheduleView | Sha1RoundView | Sha1AddView;

export function sha1F(t: number, b: number, c: number, d: number): number {
  if (t < 20) return ((b & c) | (~b & d)) >>> 0;
  if (t < 40 || t >= 60) return (b ^ c ^ d) >>> 0;
  return ((b & c) | (b & d) | (c & d)) >>> 0;
}

function padMessage(msg: number[]): number[] {
  const bitLen = msg.length * 8;
  const out = msg.slice();
  out.push(0x80);
  while (out.length % 64 !== 56) out.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  for (const w of [hi, lo]) for (let k = 24; k >= 0; k -= 8) out.push((w >>> k) & 255);
  return out;
}

function schedule(block: number[]): number[] {
  const W: number[] = [];
  for (let i = 0; i < 16; i++) W[i] = ((block[i * 4] << 24) | (block[i * 4 + 1] << 16) | (block[i * 4 + 2] << 8) | block[i * 4 + 3]) >>> 0;
  for (let t = 16; t < 80; t++) W[t] = rotl32((W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16]) >>> 0, 1);
  return W;
}

/** Fast general SHA-1 (any length) — used by benchmarks & tests. */
export function sha1Quick(msg: number[]): number[] {
  const p = padMessage(msg);
  const H = H_INIT.slice();
  for (let o = 0; o < p.length; o += 64) {
    const W = schedule(p.slice(o, o + 64));
    let [a, b, c, d, e] = H;
    for (let t = 0; t < 80; t++) {
      const temp = (rotl32(a, 5) + sha1F(t, b, c, d) + e + KS[Math.floor(t / 20)] + W[t]) >>> 0;
      e = d; d = c; c = rotl32(b, 30); b = a; a = temp;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0; H[4] = (H[4] + e) >>> 0;
  }
  const out: number[] = [];
  for (const h of H) for (let k = 24; k >= 0; k -= 8) out.push((h >>> k) & 255);
  return out;
}

const pv = (label: string, words: number[], progress?: number): Preview => {
  const bits = wordsToBits(words);
  return { label, bin: bitsToStr(bits), hex: words.map(hex8).join(''), progress };
};

export function runSHA1(plainIn: number[]): AlgoRun<Sha1View> {
  const notes: string[] = ['SHA-1 دالة Hash بدون مفتاح: حقل المفتاح غير مستخدم.'];
  let msg = plainIn;
  if (msg.length > 55) {
    msg = msg.slice(0, 55);
    notes.push('الرسالة أطول من 55 بايت: تم استخدام أول 55 بايت فقط ليبقى الشرح في كتلة واحدة (512 بت).');
  }
  const padded = padMessage(msg);
  const bitLen = msg.length * 8;
  const W = schedule(padded);
  const steps: AlgoStep<Sha1View>[] = [];
  const push = (s: AlgoStep<Sha1View>) => steps.push(s);

  const nodes: FlowNode[] = [
    { id: 'msg', label: 'Message', sub: `${msg.length} bytes`, x: 70, y: 60, tone: 'a1' },
    { id: 'pad', label: 'Padding', sub: '→ 512 bit', x: 240, y: 60, tone: 'a2' },
    { id: 'words', label: 'Words W0–15', sub: '16 × 32 bit', x: 410, y: 60, tone: 'a2' },
    { id: 'sched', label: 'Schedule', sub: 'W16 … W79', x: 580, y: 60, tone: 'a2' },
    { id: 'init', label: 'H0 … H4', sub: 'initial state', x: 240, y: 200, tone: 'a4' },
    { id: 'rounds', label: '80 Rounds', sub: 'A B C D E', x: 580, y: 200, tone: 'a4' },
    { id: 'add', label: 'Add H + ABCDE', sub: 'mod 2³²', x: 745, y: 200, w: 130, tone: 'a5' },
    { id: 'digest', label: 'Digest', sub: '160 bit', x: 745, y: 60, tone: 'a3' },
  ];
  const edges: [string, string][] = [
    ['msg', 'pad'], ['pad', 'words'], ['words', 'sched'], ['sched', 'rounds'], ['init', 'rounds'], ['rounds', 'add'], ['add', 'digest'],
  ];
  push({
    phase: 0, title: 'Overview — SHA-1',
    theory:
      'SHA-1 دالة اختزال (Hash) تحوّل رسالة بأي طول إلى بصمة ثابتة طولها 160 بت (20 بايت). المراحل: (1) الحشو Padding لتصبح الرسالة 512 بت، (2) تقسيمها إلى 16 كلمة ثم توسيعها إلى 80 كلمة W0…W79، (3) 80 جولة تحدّث خمسة سجلات A,B,C,D,E (كل منها 32 بت) بدءاً من قيم ثابتة H0…H4، (4) جمع النتيجة مع H فتخرج البصمة. لا تحتاج SHA-1 مفتاحاً، وهي تُعد غير آمنة اليوم ضد التصادمات (Collisions).',
    frames: 1, frameMs: 4200,
    view: { kind: 'overview', nodes, edges, height: 270, info: [{ label: 'Message', value: bytesToHex(msg, ' ') || '(empty)' }, { label: 'Bit length', value: `${bitLen} bit` }] },
    preview: pv('Initial state H0…H4', H_INIT),
  });

  push({
    phase: 1, title: 'Padding — الحشو', sub: `${bitLen} bit → 512 bit`,
    theory: `الحشو: (1) نلحق بت «1» بعد الرسالة مباشرةً (البايت 0x80)، (2) نضيف أصفاراً حتى يصبح الطول 448 بت (mod 512)، (3) نلحق طول الرسالة الأصلي بالبتات (${bitLen}) كعدد 64 بت Big-Endian. بذلك تصبح الكتلة 512 بت بالضبط. كل ضغطة تعرض مقطعاً جديداً بتأثير الكتابة.`,
    detail: (f) => ['الرسالة الأصلية', 'إضافة بت 1 (0x80)', 'إضافة الأصفار', 'إضافة الطول (64 bit)'][f],
    frames: 4, frameMs: 1700, sound: 'tick',
    view: { kind: 'padding', msg, padded, bitLen },
    preview: { label: 'Padded block (512-bit)', bin: padded.map((b) => b.toString(2).padStart(8, '0')).join(''), hex: bytesToHex(padded), progress: 128 },
  });

  push({
    phase: 2, title: 'Parse → W0 … W15', sub: '512 bit → 16 words',
    theory: 'نقسم الكتلة (64 بايت) إلى 16 كلمة W0…W15، كل كلمة 32 بت (4 بايت) بترتيب Big-Endian: أول بايت هو الأكثر أهمية.',
    frames: 1, frameMs: 2400, sound: 'none',
    view: { kind: 'words', W: W.slice(0, 16) },
    preview: pv('W0 … W15 (512-bit)', W.slice(0, 16)),
  });
  push({
    phase: 2, title: 'Message Schedule — W16 … W79', sub: '16 words → 80 words',
    theory: 'توسيع الكلمات: لكل t من 16 إلى 79: Wt = ROTL¹( W(t−3) ⊕ W(t−8) ⊕ W(t−14) ⊕ W(t−16) ). تُضاء الكلمات الأربع المصدر ثم الكلمة الجديدة، ويظهر قوس الإزاحة الدائرية لليسار (ROTL¹): البت الأول يصعد ويعود إلى أقصى اليمين.',
    detail: (f) => `W${f + 16} = ROTL¹( W${f + 13} ⊕ W${f + 8} ⊕ W${f + 2} ⊕ W${f} )`,
    frames: 64, frameMs: 650, sound: 'tick',
    view: { kind: 'schedule', W },
    preview: pv('Message schedule W0…W79 (first 16 words)', W.slice(0, 16)),
  });

  /* rounds */
  let [a, b, c, d, e] = H_INIT;
  for (let t = 0; t < 80; t++) {
    const stage = Math.floor(t / 20);
    const f = sha1F(t, b, c, d);
    const rot5 = rotl32(a, 5);
    const rot30 = rotl32(b, 30);
    const temp = (rot5 + f + e + KS[stage] + W[t]) >>> 0;
    const before = [a, b, c, d, e];
    const after = [temp, a, rot30, c, d];
    [a, b, c, d, e] = after;
    push({
      phase: 3 + stage, title: `Round ${t} — ${['Ch', 'Parity', 'Maj', 'Parity'][stage]}`, sub: `Round ${t}/79 · K = ${hex8(KS[stage])}`,
      theory: `الجولة ${t}: (1) نحسب f(B,C,D) = ${FNAMES[stage]}. (2) TEMP = ROTL⁵(A) + f + E + K + W${t} (mod 2³²) حيث K = ${hex8(KS[stage])}. (3) نحدّث السجلات: A ← TEMP، B ← A، C ← ROTL³⁰(B)، D ← C، E ← D. كل ضغطة تنفذ واحدة من هذه المراحل الثلاث.`,
      detail: (fr) => [`f = ${hex8(f)}`, `TEMP = ${hex8(temp)}`, `A=${hex8(temp)} B=${hex8(before[0])} C=${hex8(rot30)}`][fr],
      frames: 3, frameMs: 900, sound: 'tick',
      view: { kind: 'round', t, stage, fname: FNAMES[stage], k: KS[stage], w: W[t], before, after, f, rot5, rot30, temp },
      preview: pv(`A B C D E after round ${t}`, after),
    });
  }

  const H = H_INIT.map((h, i) => (h + after5(i)) >>> 0);
  function after5(i: number) { return [a, b, c, d, e][i]; }
  push({
    phase: 7, title: 'Add to initial state', sub: 'H = H + (A,B,C,D,E)',
    theory: 'بعد الجولة 79 نجمع كل سجل مع قيمته الابتدائية (mod 2³²): H0 = H0 + A، H1 = H1 + B، … ثم نلصق الكلمات الخمس H0‖H1‖H2‖H3‖H4 فتتكوّن البصمة (160 بت). كل ضغطة تحدّث كلمة واحدة بتأثير العدّاد.',
    detail: (f) => `H${f} = ${hex8(H_INIT[f])} + ${hex8([a, b, c, d, e][f])} = ${hex8(H[f])}`,
    frames: 5, frameMs: 1100, sound: 'tick',
    view: { kind: 'add', H0: H_INIT, regs: [a, b, c, d, e], H },
    preview: pv('Digest H0‖H1‖H2‖H3‖H4', H, 32),
  });

  const digest: number[] = [];
  for (const h of H) for (let k = 24; k >= 0; k -= 8) digest.push((h >>> k) & 255);
  const bits = wordsToBits(H);
  push({
    phase: 7, title: 'Final Digest', sub: 'SHA-1 complete',
    theory: 'اكتملت العملية: هذه هي بصمة SHA-1 (160 بت). تغيير بت واحد فقط في الرسالة يغيّر نصف بتات البصمة تقريباً (Avalanche Effect). مرّر الماوس فوق أي بايت من الناتج لإضاءة السجل الذي جاء منه.',
    frames: 1, frameMs: 3000, sound: 'none',
    view: {
      kind: 'final', label: 'SHA-1 Digest (160-bit)', hex: bytesToHex(digest), bin: bitsToStr(bits), base64: toBase64(digest),
      lines: [{ label: 'Message', value: String.fromCharCode(...msg.filter((x) => x >= 32 && x < 127)) || '(binary)' }, { label: 'Blocks', value: '1 × 512 bit' }],
    },
    preview: { ...pv('SHA-1 digest', H), origin: (j) => `bit ${j + 1}  ←  word H${Math.floor(j / 32)} = H${Math.floor(j / 32)} + ${'ABCDE'[Math.floor(j / 32)]}` },
  });

  return { algo: 'sha1', phases: SHA1_PHASES, steps, notes, result: { label: 'Digest', hex: bytesToHex(digest), bin: bitsToStr(bits) } };
}
