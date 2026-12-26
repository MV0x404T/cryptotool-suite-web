// DES — pure algorithm logic. Returns detailed step data; no UI code here.
import type { AlgoRun, AlgoStep, CipherMode, FinalView, FlowNode, OverviewView, Phase, Preview } from './types';
import {
  bitsToBytes, bitsToHex, bitsToStr, bytesToBits, bytesToHex, padBytes, permute, toBase64, xorBits,
} from './bits';

/* ------------------------------ tables ------------------------------ */
export const IP = [58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
export const FP = [40,8,48,16,56,24,64,32,39,7,47,15,55,23,63,31,38,6,46,14,54,22,62,30,37,5,45,13,53,21,61,29,36,4,44,12,52,20,60,28,35,3,43,11,51,19,59,27,34,2,42,10,50,18,58,26,33,1,41,9,49,17,57,25];
export const E = [32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1];
export const P = [16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
export const PC1 = [57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4];
export const PC2 = [14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32];
export const SHIFTS = [1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];

// each S-box is stored row-major: SBOX[i][row * 16 + col]
export const SBOX: number[][] = [
  [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7, 0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8, 4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0, 15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
  [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10, 3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5, 0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15, 13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
  [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8, 13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1, 13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7, 1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
  [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15, 13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9, 10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4, 3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
  [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9, 14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6, 4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14, 11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
  [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11, 10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8, 9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6, 4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
  [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1, 13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6, 1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2, 6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
  [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7, 1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2, 7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8, 2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11],
];

export const DES_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'pc1', label: 'PC-1' },
  { id: 'shifts', label: 'Left Shifts (K1–K16)' },
  { id: 'pc2', label: 'PC-2' },
  { id: 'ip', label: 'Initial Permutation (IP)' },
  { id: 'rounds', label: 'Feistel Rounds' },
  { id: 'swap', label: 'Final Swap' },
  { id: 'fp', label: 'Inverse IP (IP⁻¹)' },
  { id: 'final', label: 'Final Ciphertext' },
];

/* ------------------------------ views ------------------------------ */
export interface DesPermView {
  kind: 'perm';
  title: string;
  inLabel: string;
  outLabel: string;
  tableLabel: string;
  input: number[];
  output: number[];
  table: number[];
  inCols: number;
  outCols: number;
  burst?: boolean;
  final?: boolean;
  /** show a vertical divider after N output bits (e.g. L | R) */
  halves?: boolean;
}
export interface DesSplitView {
  kind: 'split';
  bits: number[];
  srcLabel: string;
  aLabel: string;
  bLabel: string;
}
export interface DesShiftView {
  kind: 'shift';
  round: number;
  shift: number;
  Cprev: number[];
  Dprev: number[];
  C: number[];
  D: number[];
}
export interface DesExpandView {
  kind: 'expand';
  round: number;
  input: number[];
  output: number[];
}
export interface DesXorView {
  kind: 'xor';
  title: string;
  aLabel: string;
  bLabel: string;
  rLabel: string;
  a: number[];
  b: number[];
  r: number[];
  group: number;
  footer?: string[];
}
export interface DesSboxView {
  kind: 'sbox';
  round: number;
  input: number[];
  groups: { bits: number[]; row: number; col: number; val: number; out: number[] }[];
}
export interface DesSwapView {
  kind: 'swap';
  L: number[];
  R: number[];
}
export type DesView =
  | OverviewView | FinalView | DesPermView | DesSplitView | DesShiftView
  | DesExpandView | DesXorView | DesSboxView | DesSwapView;

/* ------------------------------ helpers ------------------------------ */
function rotl<T>(a: T[], n: number): T[] {
  return a.slice(n).concat(a.slice(0, n));
}
const pv = (label: string, bits: number[], progress?: number, origin?: (b: number) => string): Preview => ({
  label, bin: bitsToStr(bits), hex: bitsToHex(bits), progress, origin,
});
const hx = (bits: number[]) => bitsToHex(bits);

function schedule(kBits: number[]) {
  const cd0 = permute(kBits, PC1);
  const C: number[][] = [cd0.slice(0, 28)];
  const D: number[][] = [cd0.slice(28)];
  const K: number[][] = [[]];
  for (let r = 1; r <= 16; r++) {
    C[r] = rotl(C[r - 1], SHIFTS[r - 1]);
    D[r] = rotl(D[r - 1], SHIFTS[r - 1]);
    K[r] = permute(C[r].concat(D[r]), PC2);
  }
  return { cd0, C, D, K };
}

function sboxLookup(group: number[], i: number) {
  const row = group[0] * 2 + group[5];
  const col = group[1] * 8 + group[2] * 4 + group[3] * 2 + group[4];
  const val = SBOX[i][row * 16 + col];
  return { row, col, val, out: [(val >> 3) & 1, (val >> 2) & 1, (val >> 1) & 1, val & 1] };
}

/** Fast path (no step recording) — used by benchmarks and self-tests. */
export function desEncryptQuick(plain: number[], key: number[]): number[] {
  const kBits = bytesToBits(padBytes(key, 8));
  const pBits = bytesToBits(padBytes(plain, 8));
  const { K } = schedule(kBits);
  const ip = permute(pBits, IP);
  let L = ip.slice(0, 32);
  let R = ip.slice(32);
  for (let r = 1; r <= 16; r++) {
    const x = xorBits(permute(R, E), K[r]);
    const s: number[] = [];
    for (let i = 0; i < 8; i++) s.push(...sboxLookup(x.slice(i * 6, i * 6 + 6), i).out);
    const nr = xorBits(L, permute(s, P));
    L = R;
    R = nr;
  }
  return bitsToBytes(permute(R.concat(L), FP));
}

/* ------------------------------ main run ------------------------------ */
export function runDES(plainIn: number[], keyIn: number[], mode: CipherMode = 'encrypt'): AlgoRun<DesView> {
  const isDec = mode === 'decrypt';
  const inName = isDec ? 'Ciphertext' : 'Plaintext';
  const outName = isDec ? 'Plaintext' : 'Ciphertext';
  const notes: string[] = [];
  if (plainIn.length > 8) notes.push('DES يشفّر كتلة واحدة (64 بت): تم استخدام أول 8 بايت فقط من النص.');
  if (plainIn.length < 8) notes.push('النص أقصر من 8 بايت: تمت إضافة أصفار (Zero Padding) لإكمال الكتلة.');
  if (keyIn.length !== 8) notes.push('المفتاح يجب أن يكون 8 بايت: تم القص / الإكمال بأصفار.');
  const plain = padBytes(plainIn, 8);
  const key = padBytes(keyIn, 8);
  const pBits = bytesToBits(plain);
  const kBits = bytesToBits(key);

  const { cd0, C, D, K } = schedule(kBits);
  const roundKey = (r: number) => (isDec ? K[17 - r] : K[r]);
  const roundKeyLabel = (r: number) => (isDec ? `K${17 - r}` : `K${r}`);
  const steps: AlgoStep<DesView>[] = [];
  const push = (s: AlgoStep<DesView>) => steps.push(s);

  /* ---- 0. overview ---- */
  const nodes: FlowNode[] = [
    { id: 'key', label: 'Key', sub: '64 bit', x: 55, y: 55, tone: 'a2' },
    { id: 'pc1', label: 'PC-1', sub: '64 → 56', x: 211, y: 55, tone: 'a2' },
    { id: 'shift', label: 'Left Shifts', sub: 'C, D × 16', x: 367, y: 55, tone: 'a2' },
    { id: 'pc2', label: 'PC-2', sub: '56 → 48', x: 523, y: 55, tone: 'a2' },
    { id: 'ks', label: isDec ? 'K16 … K1' : 'K1 … K16', sub: isDec ? 'reversed order' : '48 bit each', x: 679, y: 55, tone: 'a2' },
    { id: 'pt', label: inName, sub: '64 bit', x: 55, y: 195, tone: 'a1' },
    { id: 'ip', label: 'IP', sub: '64 → 64', x: 211, y: 195, tone: 'a1' },
    { id: 'rounds', label: '16 Feistel Rounds', sub: 'E · ⊕ · S · P', x: 367, y: 195, w: 130, tone: 'a4' },
    { id: 'swap', label: 'Final Swap', sub: 'R16 L16', x: 523, y: 195, tone: 'a5' },
    { id: 'fp', label: 'IP⁻¹', sub: '64 → 64', x: 679, y: 195, tone: 'a1' },
    { id: 'ct', label: outName, sub: '64 bit', x: 835, y: 195, tone: 'a3' },
  ];
  const edges: [string, string][] = [
    ['key', 'pc1'], ['pc1', 'shift'], ['shift', 'pc2'], ['pc2', 'ks'], ['ks', 'rounds'],
    ['pt', 'ip'], ['ip', 'rounds'], ['rounds', 'swap'], ['swap', 'fp'], ['fp', 'ct'],
  ];
  push({
    phase: 0, title: `Overview — DES${isDec ? ' (Decrypt)' : ''}`,
    theory:
      'DES (Data Encryption Standard) تشفير كتلي متماثل (Symmetric Block Cipher): يعالج كتلة طولها 64 بت باستخدام مفتاح 64 بت (منها 56 بت فعّالة و8 بتات للتحقق من الزوجية). تتكوّن الخوارزمية من مسارين: (1) جدولة المفاتيح (Key Schedule) التي تولّد 16 مفتاحاً فرعياً K1 إلى K16 كل منها 48 بت عبر PC-1 ثم الإزاحات ثم PC-2، و(2) مسار البيانات: تبديل ابتدائي IP ثم 16 جولة Feistel ثم تبديل نهائي وIP⁻¹. اضغط Start أو Next Step للبدء.',
    frames: 1, frameMs: 4200,
    view: {
      kind: 'overview', nodes, edges, height: 270,
      info: [
        { label: `${inName} (8 bytes)`, value: bytesToHex(plain, ' ') },
        { label: 'Key (8 bytes)', value: bytesToHex(key, ' ') },
      ],
    },
    preview: pv(`${inName} block (64-bit)`, pBits),
  });

  /* ---- generic permutation step ---- */
  const permStep = (o: {
    phase: number; title: string; sub?: string; theory: string; inLabel: string; outLabel: string;
    tableLabel: string; input: number[]; table: number[]; inCols: number; outCols: number;
    burst?: boolean; final?: boolean; halves?: boolean; previewLabel: string;
  }): number[] => {
    const output = permute(o.input, o.table);
    const n = output.length;
    push({
      phase: o.phase, title: o.title, sub: o.sub, theory: o.theory,
      detail: (f) => `output bit ${f + 1}  ←  input bit ${o.table[f]}   (value = ${o.input[o.table[f] - 1]})`,
      frames: o.burst ? 1 : n, frameMs: o.burst ? 2300 : 110, sound: o.burst ? 'none' : 'tick',
      view: {
        kind: 'perm', title: o.title, inLabel: o.inLabel, outLabel: o.outLabel, tableLabel: o.tableLabel,
        input: o.input, output, table: o.table, inCols: o.inCols, outCols: o.outCols,
        burst: o.burst, final: o.final, halves: o.halves,
      },
      preview: pv(o.previewLabel, output, o.burst ? undefined : 1,
        o.final ? (j) => `output bit ${j + 1}  ←  IP⁻¹[${j + 1}] = ${o.table[j]}  (bit ${o.table[j]} of R16‖L16)` : undefined),
    });
    return output;
  };

  /* ---- 1. PC-1 ---- */
  permStep({
    phase: 1, title: 'PC-1 — Permuted Choice 1', sub: '64-bit key → 56-bit',
    theory:
      'Permuted Choice 1: يُنقص المفتاح من 64 إلى 56 بت بإسقاط بتات الزوجية (البتات 8، 16، 24، … 64 — تظهر خافتة) ثم يُعاد ترتيب البتات الـ56 المتبقية حسب جدول PC-1. في كل ضغطة Next Step تُضاء بتة المصدر في المفتاح وتطير في مسار منحنٍ إلى مكانها الجديد.',
    inLabel: 'Key (64 bit)', outLabel: 'PC-1 output (56 bit)', tableLabel: 'جدول PC-1',
    input: kBits, table: PC1, inCols: 8, outCols: 7, previewLabel: 'PC-1(K) — 56-bit',
  });

  /* ---- 2. split C0 D0 + 16 shifts ---- */
  push({
    phase: 2, title: 'Split → C0 and D0', sub: '56-bit → 2 × 28-bit',
    theory:
      'نقسم الناتج (56 بت) إلى نصفين متساويين: C0 (أول 28 بت) وD0 (آخر 28 بت). في كل جولة سيُزاح النصفان معاً إزاحة دائرية لليسار (Circular Left Shift) بمقدار 1 أو 2 بت حسب جدول الإزاحات.',
    frames: 1, frameMs: 2200,
    view: { kind: 'split', bits: cd0, srcLabel: 'PC-1 output (56)', aLabel: 'C0 (28 bit)', bLabel: 'D0 (28 bit)' },
    preview: pv('C0 ‖ D0 (56-bit)', cd0),
  });
  for (let r = 1; r <= 16; r++) {
    push({
      phase: 2, title: `Left Shift for K${r}`, sub: `Round ${r}/16 · shift = ${SHIFTS[r - 1]} bit`,
      theory: `الجولة ${r}: نزيح C${r - 1} وD${r - 1} لليسار بمقدار ${SHIFTS[r - 1]} ${SHIFTS[r - 1] === 1 ? 'بت' : 'بتين'}. البتات التي تخرج من الطرف الأيسر لا تضيع بل تصعد في قوس وتعود إلى أقصى اليمين (دائرية)، فنحصل على C${r} وD${r}. جدول الإزاحات: 1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1.`,
      detail: () => `C${r} = ${hx(C[r])} , D${r} = ${hx(D[r])}`,
      frames: 1, frameMs: 2000,
      view: { kind: 'shift', round: r, shift: SHIFTS[r - 1], Cprev: C[r - 1], Dprev: D[r - 1], C: C[r], D: D[r] },
      preview: pv(`C${r} ‖ D${r} (56-bit)`, C[r].concat(D[r])),
    });
  }

  /* ---- 3. PC-2 ---- */
  for (let r = 1; r <= 16; r++) {
    permStep({
      phase: 3, title: `PC-2 → K${r}`, sub: `56-bit C${r}D${r} → 48-bit K${r}`, burst: r > 1,
      theory:
        r === 1
          ? 'Permuted Choice 2: من الـ56 بت (CnDn) نختار 48 بت فقط ونرتبها حسب جدول PC-2 لنحصل على المفتاح الفرعي Kn (48 بت). 8 بتات تُهمل (تظهر خافتة). لاحظ أن كل مفتاح فرعي يأخذ بتات مختلفة قليلاً لأن CnDn تتغير في كل جولة.'
          : `نطبّق PC-2 على C${r}D${r} فنحصل على المفتاح الفرعي K${r} (48 بت) = ${hx(K[r])}. (تظهر كل الأقواس دفعة واحدة بتأخير متدرّج).`,
      inLabel: `C${r}D${r} (56 bit)`, outLabel: `K${r} (48 bit)`, tableLabel: 'جدول PC-2',
      input: C[r].concat(D[r]), table: PC2, inCols: 7, outCols: 6, previewLabel: `K${r} (48-bit)`,
    });
  }

  /* ---- 4. IP ---- */
  const ip = permStep({
    phase: 4, title: 'Initial Permutation (IP)', sub: '64-bit plaintext → 64-bit',
    theory:
      'التبديل الابتدائي IP: يعيد ترتيب بتات النص الأصلي (64 بت) وفق جدول IP. لا قيمة أمنية له بذاته (صُمم لتسهيل التنفيذ على العتاد القديم) لكنه جزء من المعيار. الناتج سيُقسم بعد ذلك إلى نصفين.',
    inLabel: 'Plaintext (64 bit)', outLabel: 'IP output (64 bit)', tableLabel: 'جدول IP',
    input: pBits, table: IP, inCols: 8, outCols: 8, halves: true, previewLabel: 'IP(plaintext) — 64-bit',
  });
  const L: number[][] = [ip.slice(0, 32)];
  const R: number[][] = [ip.slice(32)];
  push({
    phase: 4, title: 'Split → L0 and R0', sub: '64-bit → 2 × 32-bit',
    theory: 'نقسم ناتج IP إلى نصفين: L0 (أول 32 بت) وR0 (آخر 32 بت). ستعمل بنية Feistel على هذين النصفين خلال 16 جولة: Ln = Rn−1 وRn = Ln−1 ⊕ f(Rn−1, Kn).',
    frames: 1, frameMs: 2200,
    view: { kind: 'split', bits: ip, srcLabel: 'IP output (64)', aLabel: 'L0 (32 bit)', bLabel: 'R0 (32 bit)' },
    preview: pv('L0 ‖ R0 (64-bit)', ip),
  });

  /* ---- 5. Feistel rounds ---- */
  for (let r = 1; r <= 16; r++) {
    const Rp = R[r - 1];
    const Lp = L[r - 1];
    const kr = roundKey(r);
    const kl = roundKeyLabel(r);
    const ER = permute(Rp, E);
    const X = xorBits(ER, kr);
    const groups = [] as { bits: number[]; row: number; col: number; val: number; out: number[] }[];
    for (let i = 0; i < 8; i++) {
      const bits = X.slice(i * 6, i * 6 + 6);
      groups.push({ bits, ...sboxLookup(bits, i) });
    }
    const S = groups.flatMap((g) => g.out);
    const Pout = permute(S, P);
    const Rn = xorBits(Lp, Pout);
    L[r] = Rp;
    R[r] = Rn;
    const sub = (t: string) => `Round ${r}/16 · ${t}`;

    push({
      phase: 5, title: `Round ${r} — Expansion E`, sub: sub('Expansion E'),
      theory: `التوسيع E: نأخذ R${r - 1} (32 بت) ونقسمه إلى 8 مجموعات من 4 بتات. نكرّر لكل مجموعة بتّاً من كل جانب: آخر بت من المجموعة السابقة في أولها، وأول بت من المجموعة التالية في آخرها (بشكل دائري). تصبح كل مجموعة 6 بتات والناتج 48 بت — ليطابق طول المفتاح الفرعي ${kl}.`,
      frames: 1, frameMs: 2400, sound: 'none',
      view: { kind: 'expand', round: r, input: Rp, output: ER },
      preview: pv(`E(R${r - 1}) — 48-bit`, ER),
    });
    push({
      phase: 5, title: `Round ${r} — XOR with ${kl}`, sub: sub(`E(R${r - 1}) ⊕ ${kl}`),
      theory: `نجمع E(R${r - 1}) مع المفتاح الفرعي ${kl} بعملية XOR بت ببت: الناتج 0 إذا تطابق البتان و1 إذا اختلفا. هنا فقط يدخل المفتاح في الجولة. الناتج (48 بت) سيُقسم إلى 8 مجموعات B1…B8 كل منها 6 بتات.`,
      frames: 1, frameMs: 2400, sound: 'none',
      view: { kind: 'xor', title: `E(R${r - 1}) ⊕ ${kl}`, aLabel: `E(R${r - 1})`, bLabel: kl, rLabel: 'B1…B8', a: ER, b: kr, r: X, group: 6 },
      preview: pv(`E(R${r - 1}) ⊕ ${kl} — 48-bit`, X),
    });
    push({
      phase: 5, title: `Round ${r} — S-Boxes`, sub: sub('S-Boxes (48 → 32)'),
      theory: `الصناديق S: كل مجموعة Bi من 6 بتات تدخل الصندوق Si. البت الأول والأخير (بلون الصف) يحددان الصف 0–3، والبتات الأربع الوسطى (بلون العمود) تحدد العمود 0–15. الخلية عند التقاطع تحتوي رقماً 0–15 يتحول إلى 4 بتات. هذه الخطوة غير الخطية هي سرّ قوة DES (Confusion). كل ضغطة تعالج صندوقاً واحداً.`,
      detail: (f) => `S${f + 1}: row = ${groups[f].row} (${groups[f].bits[0]}${groups[f].bits[5]}₂), col = ${groups[f].col} (${groups[f].bits.slice(1, 5).join('')}₂)  →  ${groups[f].val} = ${groups[f].out.join('')}₂`,
      frames: 8, frameMs: 1700, sound: 'tick',
      view: { kind: 'sbox', round: r, input: X, groups },
      preview: pv(`S-Box output — 32-bit`, S, 4),
    });
    push({
      phase: 5, title: `Round ${r} — Permutation P`, sub: sub('Permutation P'),
      theory: `التبديل P: نعيد ترتيب الـ32 بت الخارجة من الصناديق S وفق جدول P، بحيث تتوزع بتات كل صندوق على عدة صناديق في الجولة التالية (Diffusion). الناتج هو f(R${r - 1}, K${r}).`,
      detail: (f) => `output bit ${f + 1}  ←  input bit ${P[f]}   (value = ${S[P[f] - 1]})`,
      frames: r === 1 ? 32 : 1, frameMs: r === 1 ? 110 : 2300, sound: r === 1 ? 'tick' : 'none',
      view: {
        kind: 'perm', title: `P(S-Box output)`, inLabel: 'S-Box output (32)', outLabel: `f(R${r - 1},K${r}) (32)`, tableLabel: 'جدول P',
        input: S, output: Pout, table: P, inCols: 4, outCols: 4, burst: r > 1,
      },
      preview: pv(`f(R${r - 1}, K${r}) — 32-bit`, Pout, r === 1 ? 1 : undefined),
    });
    push({
      phase: 5, title: `Round ${r} — L ⊕ f → R${r}`, sub: sub(`R${r} = L${r - 1} ⊕ f`),
      theory: `نجمع النصف الأيسر L${r - 1} مع f(R${r - 1}, K${r}) بـ XOR فنحصل على R${r} الجديد، أما L${r} فتساوي R${r - 1} مباشرةً. بعد هذه الخطوة تنتهي الجولة ${r}${r < 16 ? ` وتبدأ الجولة ${r + 1} بالنصفين الجديدين.` : ' وهي الجولة الأخيرة.'}`,
      frames: 1, frameMs: 2400, sound: 'none',
      view: {
        kind: 'xor', title: `L${r - 1} ⊕ f(R${r - 1}, K${r})`, aLabel: `L${r - 1}`, bLabel: `f(R${r - 1},K${r})`, rLabel: `R${r}`,
        a: Lp, b: Pout, r: Rn, group: 4,
        footer: [`L${r} = R${r - 1} = ${hx(Rp)}`, `R${r} = ${hx(Rn)}`],
      },
      preview: pv(`L${r} ‖ R${r} — 64-bit`, L[r].concat(R[r])),
    });
  }

  /* ---- 6. swap ---- */
  const pre = R[16].concat(L[16]);
  push({
    phase: 6, title: 'Final Swap — R16 L16', sub: 'swap the two halves',
    theory: 'التبديل النهائي (32-bit Swap): بعد الجولة 16 نبدّل مكاني النصفين فيصبح الترتيب R16 ثم L16 بدلاً من L16 ثم R16. هذا ما يجعل فك التشفير ممكناً بنفس الخوارزمية تماماً مع عكس ترتيب المفاتيح K16…K1.',
    frames: 1, frameMs: 2600, sound: 'swap',
    view: { kind: 'swap', L: L[16], R: R[16] },
    preview: pv('R16 ‖ L16 (pre-output)', pre),
  });

  /* ---- 7. IP^-1 ---- */
  const cBits = permStep({
    phase: 7, title: 'Inverse IP (IP⁻¹)', sub: `64-bit pre-output → ${outName.toLowerCase()}`,
    theory: `التبديل النهائي IP⁻¹ هو معكوس IP تماماً: يعيد ترتيب R16L16 ليعطي ${isDec ? 'النص الأصلي' : 'النص المشفر'} (64 بت). مرّر الماوس فوق أي بت في الناتج (هنا أو في صندوق Final Output) لترى البت المصدر وخط الربط.`,
    inLabel: 'R16 ‖ L16 (64 bit)', outLabel: `${outName} (64 bit)`, tableLabel: 'جدول IP⁻¹',
    input: pre, table: FP, inCols: 8, outCols: 8, final: true, previewLabel: `IP⁻¹ output — ${outName}`,
  });

  /* ---- 8. final ---- */
  const cBytes = bitsToBytes(cBits);
  const decodedText = isDec
    ? cBytes.filter((b) => b >= 32 && b < 127).map((b) => String.fromCharCode(b)).join('')
    : undefined;
  const final: FinalView = {
    kind: 'final', label: `DES ${outName} (64-bit block)`, hex: bytesToHex(cBytes), bin: bitsToStr(cBits),
    text: decodedText || undefined,
    base64: toBase64(cBytes),
    lines: [
      { label: inName, value: bytesToHex(plain, ' ') },
      { label: 'Key', value: bytesToHex(key, ' ') },
      { label: 'Mode', value: isDec ? 'Decrypt (K16 → K1)' : 'Encrypt (K1 → K16)' },
      { label: 'Rounds', value: '16 Feistel rounds' },
    ],
  };
  push({
    phase: 8, title: `Final ${outName}`, sub: isDec ? 'DES decryption complete' : 'DES block complete',
    theory: isDec
      ? 'اكتمل فك التشفير: تم استرجاع النص الأصلي باستخدام نفس الخوارزمية مع عكس ترتيب المفاتيح الفرعية (K16 … K1).'
      : 'اكتمل التشفير: النص المشفر (64 بت) جاهز. بنفس المفتاح يمكن فك التشفير بتطبيق الخوارزمية نفسها مع استخدام المفاتيح بترتيب معكوس (K16 … K1).',
    frames: 1, frameMs: 3000, sound: 'none',
    view: final,
    preview: pv(`${outName} (DES)`, cBits, undefined, (j) => `output bit ${j + 1}  ←  IP⁻¹[${j + 1}] = ${FP[j]}  (bit ${FP[j]} of R16‖L16)`),
  });

  return {
    algo: 'des', phases: DES_PHASES, steps, notes,
    result: { label: outName, hex: bytesToHex(cBytes), bin: bitsToStr(cBits), text: decodedText },
  };
}
