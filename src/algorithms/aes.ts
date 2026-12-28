// AES-128 — pure algorithm logic (FIPS 197). Returns detailed step data; no UI code here.
import type { AlgoRun, AlgoStep, CipherMode, FinalView, FlowNode, OverviewView, Phase, Preview } from './types';
import { bitsToStr, bytesToBits, bytesToHex, hex2, padBytes, toBase64 } from './bits';

/* ------------------------------ GF(2^8) math ------------------------------ */
const rotl8 = (x: number, s: number) => ((x << s) | (x >>> (8 - s))) & 0xff;

export const xtime = (x: number) => ((x << 1) ^ (x & 0x80 ? 0x1b : 0)) & 0xff;

export function gfMul(a: number, b: number): number {
  let p = 0;
  let aa = a & 0xff;
  let bb = b & 0xff;
  for (let i = 0; i < 8; i++) {
    if (bb & 1) p ^= aa;
    aa = xtime(aa);
    bb >>>= 1;
  }
  return p & 0xff;
}

/* ------------------------------ S-Box & InvS-Box ------------------------------ */
// Derived directly from FIPS 197 affine transformation over GF(2^8) multiplicative inverses.
export const SBOX: number[] = new Array(256);
export const INV_SBOX: number[] = new Array(256);
(() => {
  let p = 1;
  let q = 1;
  do {
    p = p ^ (p << 1) ^ (p & 0x80 ? 0x1b : 0);
    p &= 0xff;
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q ^= q & 0x80 ? 0x09 : 0;
    q &= 0xff;
    const xformed = (q ^ rotl8(q, 1) ^ rotl8(q, 2) ^ rotl8(q, 3) ^ rotl8(q, 4) ^ 0x63) & 0xff;
    SBOX[p] = xformed;
  } while (p !== 1);
  SBOX[0] = 0x63;
  for (let i = 0; i < 256; i++) INV_SBOX[SBOX[i]] = i;
})();

export const RCON = [0x00, 0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

export const MIX_MAT = [
  [0x02, 0x03, 0x01, 0x01],
  [0x01, 0x02, 0x03, 0x01],
  [0x01, 0x01, 0x02, 0x03],
  [0x03, 0x01, 0x01, 0x02],
];

export const INV_MIX_MAT = [
  [0x0e, 0x0b, 0x0d, 0x09],
  [0x09, 0x0e, 0x0b, 0x0d],
  [0x0d, 0x09, 0x0e, 0x0b],
  [0x0b, 0x0d, 0x09, 0x0e],
];

/* ------------------------------ core AES-128 ops ------------------------------ */
// State is stored as 16 bytes in column-major order: state[col * 4 + row].
const subBytes = (s: number[], inv = false) => {
  const box = inv ? INV_SBOX : SBOX;
  return s.map((b) => box[b & 0xff]);
};

const shiftRows = (s: number[], inv = false) => {
  const out = new Array<number>(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const srcC = inv ? (c - r + 4) % 4 : (c + r) % 4;
      out[c * 4 + r] = s[srcC * 4 + r];
    }
  }
  return out;
};

const mixColumns = (s: number[], inv = false) => {
  const M = inv ? INV_MIX_MAT : MIX_MAT;
  const out = new Array<number>(16);
  for (let c = 0; c < 4; c++) {
    const col = [s[c * 4], s[c * 4 + 1], s[c * 4 + 2], s[c * 4 + 3]];
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        gfMul(M[r][0], col[0]) ^
        gfMul(M[r][1], col[1]) ^
        gfMul(M[r][2], col[2]) ^
        gfMul(M[r][3], col[3]);
    }
  }
  return out;
};

const addRoundKey = (s: number[], rk: number[]) => s.map((b, i) => (b ^ rk[i]) & 0xff);

const rotWord = (w: number[]) => [w[1], w[2], w[3], w[0]];
const subWord = (w: number[]) => w.map((b) => SBOX[b & 0xff]);
const xorWord = (a: number[], b: number[]) => a.map((v, i) => (v ^ b[i]) & 0xff);

export interface KeyRoundTrace {
  round: number;
  prevLast: number[];
  prevFirst: number[];
  rotated: number[];
  subbed: number[];
  rconWord: number[];
  afterRcon: number[];
  words: number[][]; // 4 new words for this round key
  roundKey: number[]; // 16 bytes
}

export function keyExpansion128(key16: number[]): { roundKeys: number[][]; traces: KeyRoundTrace[] } {
  const k = padBytes(key16, 16);
  const words: number[][] = [];
  for (let i = 0; i < 4; i++) words.push(k.slice(i * 4, i * 4 + 4));
  const roundKeys: number[][] = [k.slice()];
  const traces: KeyRoundTrace[] = [];

  for (let r = 1; r <= 10; r++) {
    const prevLast = words[r * 4 - 1].slice();
    const prevFirst = words[r * 4 - 4].slice();
    const rotated = rotWord(prevLast);
    const subbed = subWord(rotated);
    const rconWord = [RCON[r], 0, 0, 0];
    const afterRcon = xorWord(subbed, rconWord);

    const w0 = xorWord(prevFirst, afterRcon);
    const w1 = xorWord(words[r * 4 - 3], w0);
    const w2 = xorWord(words[r * 4 - 2], w1);
    const w3 = xorWord(words[r * 4 - 1], w2);
    words.push(w0, w1, w2, w3);
    const rk = [...w0, ...w1, ...w2, ...w3];
    roundKeys.push(rk);
    traces.push({ round: r, prevLast, prevFirst, rotated, subbed, rconWord, afterRcon, words: [w0, w1, w2, w3], roundKey: rk });
  }
  return { roundKeys, traces };
}

/** Fast path (no step recording) for benchmarks. */
export function aesEncryptQuick(plain16: number[], key16: number[]): number[] {
  let state = padBytes(plain16, 16);
  const { roundKeys } = keyExpansion128(key16);
  state = addRoundKey(state, roundKeys[0]);
  for (let r = 1; r <= 9; r++) {
    state = addRoundKey(mixColumns(shiftRows(subBytes(state))), roundKeys[r]);
  }
  return addRoundKey(shiftRows(subBytes(state)), roundKeys[10]);
}

/* ------------------------------ phases & views ------------------------------ */
export const AES_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'keyexp', label: 'Key Expansion' },
  { id: 'state', label: 'Load 4×4 State' },
  { id: 'initark', label: 'Initial AddRoundKey' },
  { id: 'rounds', label: 'Rounds 1–9' },
  { id: 'finalr', label: 'Final Round 10' },
  { id: 'final', label: 'Final Output' },
];

export interface AesKeyView {
  kind: 'key';
  round: number;
  initKey?: number[];
  trace?: KeyRoundTrace;
  allKeys: number[][];
}
export interface AesStateLoadView {
  kind: 'load';
  bytes: number[];
  label: string;
}
export interface AesAddKeyView {
  kind: 'ark';
  round: number;
  keyIdx: number;
  before: number[];
  roundKey: number[];
  after: number[];
}
export interface AesSubBytesView {
  kind: 'sub';
  round: number;
  inv: boolean;
  before: number[];
  after: number[];
  perByte: boolean;
}
export interface AesShiftRowsView {
  kind: 'shift';
  round: number;
  inv: boolean;
  before: number[];
  after: number[];
}
export interface AesMixColView {
  kind: 'mix';
  round: number;
  inv: boolean;
  before: number[];
  after: number[];
  matrix: number[][];
}
export type AesView =
  | OverviewView
  | FinalView
  | AesKeyView
  | AesStateLoadView
  | AesAddKeyView
  | AesSubBytesView
  | AesShiftRowsView
  | AesMixColView;

const pvBytes = (label: string, b: number[], progress?: number, origin?: (bit: number) => string): Preview => ({
  label,
  hex: bytesToHex(b),
  bin: bitsToStr(bytesToBits(b)),
  progress,
  origin,
});

export function runAES(plainIn: number[], keyIn: number[], mode: CipherMode = 'encrypt'): AlgoRun<AesView> {
  const isDec = mode === 'decrypt';
  const inName = isDec ? 'Ciphertext' : 'Plaintext';
  const outName = isDec ? 'Plaintext' : 'Ciphertext';
  const notes: string[] = [];
  if (plainIn.length > 16) notes.push('AES-128 يعالج كتلة واحدة (16 بايت / 128 بت): تم استخدام أول 16 بايت فقط.');
  if (plainIn.length < 16) notes.push('النص أقصر من 16 بايت: تمت إضافة أصفار (Zero Padding) لإكمال الكتلة.');
  if (keyIn.length !== 16) notes.push('مفتاح AES-128 يجب أن يكون 16 بايت (128 بت): تم القص / الإكمال بأصفار.');

  const input = padBytes(plainIn, 16);
  const key = padBytes(keyIn, 16);
  const { roundKeys, traces } = keyExpansion128(key);

  const steps: AlgoStep<AesView>[] = [];
  const push = (s: AlgoStep<AesView>) => steps.push(s);

  /* ---- 0. Overview ---- */
  const nodes: FlowNode[] = isDec
    ? [
        { id: 'key', label: 'Key', sub: '128 bit', x: 75, y: 55, tone: 'a2' },
        { id: 'kexp', label: 'Key Expansion', sub: '44 words · Rcon', x: 265, y: 55, w: 135, tone: 'a2' },
        { id: 'rks', label: 'K10 … K0', sub: 'reversed order', x: 455, y: 55, w: 112, tone: 'a2' },
        { id: 'in', label: inName, sub: '128 bit (4×4)', x: 75, y: 195, w: 115, tone: 'a1' },
        { id: 'ark0', label: 'AddRoundKey', sub: 'State ⊕ K10', x: 255, y: 195, w: 120, tone: 'a4' },
        { id: 'r9', label: '9 Inverse Rounds', sub: 'ISR · ISB · ARK · IMC', x: 455, y: 195, w: 155, tone: 'a5' },
        { id: 'r10', label: 'Final Round 10', sub: 'ISR · ISB · ARK K0', x: 655, y: 195, w: 145, tone: 'a4' },
        { id: 'out', label: outName, sub: '128 bit', x: 830, y: 195, tone: 'a3' },
      ]
    : [
        { id: 'key', label: 'Key', sub: '128 bit', x: 75, y: 55, tone: 'a2' },
        { id: 'kexp', label: 'Key Expansion', sub: '44 words · Rcon', x: 265, y: 55, w: 135, tone: 'a2' },
        { id: 'rks', label: 'K0 … K10', sub: '11 round keys', x: 455, y: 55, w: 112, tone: 'a2' },
        { id: 'in', label: inName, sub: '128 bit (4×4)', x: 75, y: 195, w: 115, tone: 'a1' },
        { id: 'ark0', label: 'AddRoundKey', sub: 'State ⊕ K0', x: 255, y: 195, w: 120, tone: 'a4' },
        { id: 'r9', label: '9 Full Rounds', sub: 'SB · SR · MC · ARK', x: 455, y: 195, w: 145, tone: 'a5' },
        { id: 'r10', label: 'Final Round 10', sub: 'SB · SR · ARK K10', x: 655, y: 195, w: 145, tone: 'a4' },
        { id: 'out', label: outName, sub: '128 bit', x: 830, y: 195, tone: 'a3' },
      ];
  const edges: [string, string][] = [
    ['key', 'kexp'], ['kexp', 'rks'], ['rks', 'ark0'], ['rks', 'r9'], ['rks', 'r10'],
    ['in', 'ark0'], ['ark0', 'r9'], ['r9', 'r10'], ['r10', 'out'],
  ];

  push({
    phase: 0,
    title: `Overview — AES-128${isDec ? ' (Decrypt)' : ''}`,
    theory: isDec
      ? 'فك تشفير AES-128 يعكس كل عملية في التشفير باستخدام نفس المفاتيح الفرعية بترتيب معكوس (من K10 إلى K0): نبدأ بـ AddRoundKey مع K10، ثم 9 جولات عكسية (InvShiftRows ثم InvSubBytes ثم AddRoundKey ثم InvMixColumns)، وأخيراً الجولة 10 بدون InvMixColumns لنستعيد النص الأصلي.'
      : 'AES-128 (Advanced Encryption Standard) هو معيار التشفير الكتلي العالمي: يعالج كتلة طولها 128 بت (16 بايت في مصفوفة 4×4) بمفتاح 128 بت خلال 10 جولات. يبدأ بـ Key Expansion لتوليد 11 مفتاحاً فرعياً (K0…K10)، ثم AddRoundKey مبدئي، ثم 9 جولات كاملة (SubBytes, ShiftRows, MixColumns, AddRoundKey)، وجولة 10 أخيرة بدون MixColumns. اضغط Start أو Next Step للبدء.',
    frames: 1,
    frameMs: 4200,
    view: {
      kind: 'overview',
      nodes,
      edges,
      height: 270,
      info: [
        { label: `${inName} (16 bytes)`, value: bytesToHex(input, ' ') },
        { label: 'Key (16 bytes / 128-bit)', value: bytesToHex(key, ' ') },
      ],
    },
    preview: pvBytes(`${inName} block (128-bit)`, input),
  });

  /* ---- 1. Key Expansion ---- */
  push({
    phase: 1,
    title: 'Key Expansion — Initial K0',
    sub: '16-byte key → W0, W1, W2, W3',
    theory: 'نبدأ بتقسيم المفتاح الأصلي (16 بايت) إلى 4 كلمات (W0…W3) كل كلمة 4 بايت بالترتيب العمودي، وهي تشكّل المفتاح الفرعي الأول K0. بعد ذلك سنولّد K1 إلى K10 بحيث يعتمد كل مفتاح على السابق باستخدام RotWord و SubWord و Rcon.',
    frames: 1,
    frameMs: 2200,
    view: { kind: 'key', round: 0, initKey: key, allKeys: roundKeys },
    preview: pvBytes('Round Key K0 (128-bit)', roundKeys[0]),
  });

  for (const tr of traces) {
    const baseW = tr.round * 4;
    push({
      phase: 1,
      title: `Key Expansion → K${tr.round}`,
      sub: `W${baseW}…W${baseW + 3} · Rcon[${tr.round}] = ${hex2(RCON[tr.round])}`,
      theory: `توليد المفتاح الفرعي K${tr.round}: نأخذ آخر كلمة سابقة W${baseW - 1} (${bytesToHex(tr.prevLast, ' ')})، ندوّر بايتاتها لليسار (RotWord)، نمرّرها على صندوق S-Box (SubWord)، نجمعها بـ XOR مع ثابت الجولة Rcon[${tr.round}] (${hex2(RCON[tr.round])} 00 00 00)، ثم نجمع الناتج بـ XOR مع W${baseW - 4} للحصول على W${baseW}، وبقية الكلمات بالتتابع.`,
      detail: (f) => {
        if (f === 0) return `RotWord(W${baseW - 1}): ${bytesToHex(tr.prevLast, ' ')} → ${bytesToHex(tr.rotated, ' ')}`;
        if (f === 1) return `SubWord: ${bytesToHex(tr.rotated, ' ')} → ${bytesToHex(tr.subbed, ' ')}`;
        if (f === 2) return `XOR Rcon[${tr.round}]: ${bytesToHex(tr.subbed, ' ')} ⊕ ${bytesToHex(tr.rconWord, ' ')} = ${bytesToHex(tr.afterRcon, ' ')}`;
        return `K${tr.round} = ${bytesToHex(tr.roundKey, ' ')}`;
      },
      frames: 4,
      frameMs: tr.round === 1 ? 1500 : 750,
      sound: 'tick',
      view: { kind: 'key', round: tr.round, trace: tr, allKeys: roundKeys },
      preview: pvBytes(`Round Key K${tr.round} (128-bit)`, tr.roundKey),
    });
  }

  /* ---- 2. Load 4×4 State ---- */
  push({
    phase: 2,
    title: `Load ${inName} into 4×4 State`,
    sub: 'Column-major order: State[row, col] = byte[col·4 + row]',
    theory: `تُرتَّب بايتات ${isDec ? 'النص المشفر' : 'النص الأصلي'} الـ 16 داخل مصفوفة State بحجم 4×4 بترتيب عمودي (Column-Major): العمود الأول يحتوي البايتات 0–3، العمود الثاني 4–7، الثالث 8–11، والرابع 12–15.`,
    detail: (f) => `Column ${f}: [${input.slice(f * 4, f * 4 + 4).map(hex2).join(' ')}]`,
    frames: 4,
    frameMs: 900,
    sound: 'tick',
    view: { kind: 'load', bytes: input, label: `${inName} (column-major)` },
    preview: pvBytes('Initial State (128-bit)', input),
  });

  /* ---- 3. Initial AddRoundKey ---- */
  let state = input.slice();
  const initKeyIdx = isDec ? 10 : 0;
  const afterInitArk = addRoundKey(state, roundKeys[initKeyIdx]);
  push({
    phase: 3,
    title: `Initial AddRoundKey (K${initKeyIdx})`,
    sub: `State ← State ⊕ K${initKeyIdx}`,
    theory: `قبل الدخول في الجولات نجمع كل بايت في مصفوفة State مع البايت المقابل في المفتاح الفرعي K${initKeyIdx} بعملية XOR. هذه هي الخطوة التي تُدخل المفتاح منذ اللحظة الأولى.`,
    detail: (f) => {
      const i = f * 4;
      return `Col ${f}: ${state.slice(i, i + 4).map(hex2).join(' ')} ⊕ ${roundKeys[initKeyIdx].slice(i, i + 4).map(hex2).join(' ')} = ${afterInitArk.slice(i, i + 4).map(hex2).join(' ')}`;
    },
    frames: 4,
    frameMs: 1100,
    sound: 'tick',
    view: { kind: 'ark', round: 0, keyIdx: initKeyIdx, before: state, roundKey: roundKeys[initKeyIdx], after: afterInitArk },
    preview: pvBytes(`After AddRoundKey K${initKeyIdx}`, afterInitArk),
  });
  state = afterInitArk;

  /* ---- 4. Rounds 1–9 ---- */
  for (let r = 1; r <= 9; r++) {
    if (!isDec) {
      // SubBytes
      const sSub = subBytes(state, false);
      const perByte = r === 1;
      push({
        phase: 4,
        title: `Round ${r} — SubBytes`,
        sub: `Round ${r}/10 · Non-linear S-Box substitution`,
        theory: `SubBytes: يُستبدل كل بايت في المصفوفة بقيمته من جدول AES S-Box (16×16). الرقم الأول (High nibble) يحدد الصف والرقم الثاني (Low nibble) يحدد العمود. هذه الخطوة غير الخطية هي أساس قوة AES ضد التحليل التفاضلي والخطي (Confusion).`,
        detail: (f) => {
          if (perByte) {
            const b = state[f];
            const out = sSub[f];
            return `byte[${f}] = 0x${hex2(b)} → S-Box[${(b >>> 4).toString(16)}][${(b & 0xf).toString(16)}] = 0x${hex2(out)}`;
          }
          const c = f * 4;
          return `Col ${f}: ${state.slice(c, c + 4).map(hex2).join(' ')} → ${sSub.slice(c, c + 4).map(hex2).join(' ')}`;
        },
        frames: perByte ? 16 : 4,
        frameMs: perByte ? 420 : 650,
        sound: 'tick',
        view: { kind: 'sub', round: r, inv: false, before: state, after: sSub, perByte },
        preview: pvBytes(`Round ${r} · after SubBytes`, sSub),
      });
      state = sSub;

      // ShiftRows
      const sShift = shiftRows(state, false);
      push({
        phase: 4,
        title: `Round ${r} — ShiftRows`,
        sub: `Round ${r}/10 · Cyclic left shift per row (0, 1, 2, 3)`,
        theory: `ShiftRows: نزيح كل صف في المصفوفة دائرياً نحو اليسار بمقدار رقم الصف: الصف 0 لا يتحرك، الصف 1 يُزاح بايت واحد، الصف 2 بايتين، والصف 3 ثلاث بايتات. هذا ينشر البايتات عبر أعمدة مختلفة قبل عملية MixColumns (Diffusion).`,
        detail: (f) => `Row ${f}: shifted left by ${f} byte${f === 1 ? '' : 's'}`,
        frames: 4,
        frameMs: 850,
        sound: 'swap',
        view: { kind: 'shift', round: r, inv: false, before: state, after: sShift },
        preview: pvBytes(`Round ${r} · after ShiftRows`, sShift),
      });
      state = sShift;

      // MixColumns
      const sMix = mixColumns(state, false);
      push({
        phase: 4,
        title: `Round ${r} — MixColumns`,
        sub: `Round ${r}/10 · GF(2⁸) matrix multiplication`,
        theory: `MixColumns: نضرب كل عمود في المصفوفة بمصفوفة ثابتة [02 03 01 01; 01 02 03 01; 01 01 02 03; 03 01 01 02] داخل حقل غالوا GF(2⁸) مع كثير الحدود x⁸ + x⁴ + x³ + x + 1 (0x11B)، حيث الجمع هو XOR. كل بايت في العمود الناتج يتأثر بجميع بايتات العمود الأربعة.`,
        detail: (f) => {
          const i = f * 4;
          return `Col ${f}: [${state.slice(i, i + 4).map(hex2).join(' ')}] → [${sMix.slice(i, i + 4).map(hex2).join(' ')}]`;
        },
        frames: 4,
        frameMs: 950,
        sound: 'tick',
        view: { kind: 'mix', round: r, inv: false, before: state, after: sMix, matrix: MIX_MAT },
        preview: pvBytes(`Round ${r} · after MixColumns`, sMix),
      });
      state = sMix;

      // AddRoundKey
      const sArk = addRoundKey(state, roundKeys[r]);
      push({
        phase: 4,
        title: `Round ${r} — AddRoundKey (K${r})`,
        sub: `Round ${r}/10 · State ⊕ K${r}`,
        theory: `AddRoundKey: نجمع المصفوفة الناتجة مع المفتاح الفرعي K${r} بعملية XOR بايت ببايت لتنتهي الجولة ${r}.`,
        detail: (f) => {
          const i = f * 4;
          return `Col ${f}: ${state.slice(i, i + 4).map(hex2).join(' ')} ⊕ ${roundKeys[r].slice(i, i + 4).map(hex2).join(' ')} = ${sArk.slice(i, i + 4).map(hex2).join(' ')}`;
        },
        frames: 4,
        frameMs: 700,
        sound: 'tick',
        view: { kind: 'ark', round: r, keyIdx: r, before: state, roundKey: roundKeys[r], after: sArk },
        preview: pvBytes(`Round ${r} · after K${r}`, sArk),
      });
      state = sArk;
    } else {
      // Decrypt round r (1..9): InvShiftRows -> InvSubBytes -> AddRoundKey(K[10-r]) -> InvMixColumns
      const keyIdx = 10 - r;

      const sShift = shiftRows(state, true);
      push({
        phase: 4,
        title: `Round ${r} — InvShiftRows`,
        sub: `Decrypt ${r}/10 · Cyclic right shift per row (0, 1, 2, 3)`,
        theory: `InvShiftRows: عكس ShiftRows — نزيح كل صف دائرياً نحو اليمين بمقدار رقم الصف (0، 1، 2، 3) لإرجاع البايتات لمواضعها الأصلية.`,
        detail: (f) => `Row ${f}: shifted right by ${f} byte${f === 1 ? '' : 's'}`,
        frames: 4,
        frameMs: 850,
        sound: 'swap',
        view: { kind: 'shift', round: r, inv: true, before: state, after: sShift },
        preview: pvBytes(`Round ${r} · after InvShiftRows`, sShift),
      });
      state = sShift;

      const sSub = subBytes(state, true);
      const perByte = r === 1;
      push({
        phase: 4,
        title: `Round ${r} — InvSubBytes`,
        sub: `Decrypt ${r}/10 · Inverse S-Box substitution`,
        theory: `InvSubBytes: نستبدل كل بايت باستخدام جدول Inverse S-Box لإلغاء تأثير SubBytes وإرجاع القيم الأصلية قبل التبديل غير الخطي.`,
        detail: (f) => {
          if (perByte) {
            const b = state[f];
            return `byte[${f}] = 0x${hex2(b)} → InvS-Box[${(b >>> 4).toString(16)}][${(b & 0xf).toString(16)}] = 0x${hex2(sSub[f])}`;
          }
          const c = f * 4;
          return `Col ${f}: ${state.slice(c, c + 4).map(hex2).join(' ')} → ${sSub.slice(c, c + 4).map(hex2).join(' ')}`;
        },
        frames: perByte ? 16 : 4,
        frameMs: perByte ? 420 : 650,
        sound: 'tick',
        view: { kind: 'sub', round: r, inv: true, before: state, after: sSub, perByte },
        preview: pvBytes(`Round ${r} · after InvSubBytes`, sSub),
      });
      state = sSub;

      const sArk = addRoundKey(state, roundKeys[keyIdx]);
      push({
        phase: 4,
        title: `Round ${r} — AddRoundKey (K${keyIdx})`,
        sub: `Decrypt ${r}/10 · State ⊕ K${keyIdx}`,
        theory: `AddRoundKey: نجمع المصفوفة بعملية XOR مع المفتاح الفرعي K${keyIdx} (بالترتيب العكسي من K9 نزولاً إلى K1).`,
        detail: (f) => {
          const i = f * 4;
          return `Col ${f}: ${state.slice(i, i + 4).map(hex2).join(' ')} ⊕ ${roundKeys[keyIdx].slice(i, i + 4).map(hex2).join(' ')} = ${sArk.slice(i, i + 4).map(hex2).join(' ')}`;
        },
        frames: 4,
        frameMs: 700,
        sound: 'tick',
        view: { kind: 'ark', round: r, keyIdx, before: state, roundKey: roundKeys[keyIdx], after: sArk },
        preview: pvBytes(`Round ${r} · after K${keyIdx}`, sArk),
      });
      state = sArk;

      const sMix = mixColumns(state, true);
      push({
        phase: 4,
        title: `Round ${r} — InvMixColumns`,
        sub: `Decrypt ${r}/10 · GF(2⁸) inverse matrix`,
        theory: `InvMixColumns: نضرب كل عمود في المصفوفة العكسية [0E 0B 0D 09; 09 0E 0B 0D; 0D 09 0E 0B; 0B 0D 09 0E] داخل GF(2⁸) لإلغاء تأثير MixColumns بالكامل.`,
        detail: (f) => {
          const i = f * 4;
          return `Col ${f}: [${state.slice(i, i + 4).map(hex2).join(' ')}] → [${sMix.slice(i, i + 4).map(hex2).join(' ')}]`;
        },
        frames: 4,
        frameMs: 950,
        sound: 'tick',
        view: { kind: 'mix', round: r, inv: true, before: state, after: sMix, matrix: INV_MIX_MAT },
        preview: pvBytes(`Round ${r} · after InvMixColumns`, sMix),
      });
      state = sMix;
    }
  }

  /* ---- 5. Final Round 10 (no MixColumns / InvMixColumns) ---- */
  if (!isDec) {
    const sSub = subBytes(state, false);
    push({
      phase: 5,
      title: 'Round 10 — SubBytes',
      sub: 'Final round (no MixColumns)',
      theory: 'الجولة العاشرة والأخيرة تبدأ كالمعتاد بـ SubBytes. لا تحتوي هذه الجولة على MixColumns لأن حذفها لا يقلّل الأمان ويجعل بنية فك التشفير متماثلة تماماً.',
      detail: (f) => `Col ${f}: ${state.slice(f * 4, f * 4 + 4).map(hex2).join(' ')} → ${sSub.slice(f * 4, f * 4 + 4).map(hex2).join(' ')}`,
      frames: 4,
      frameMs: 700,
      sound: 'tick',
      view: { kind: 'sub', round: 10, inv: false, before: state, after: sSub, perByte: false },
      preview: pvBytes('Round 10 · after SubBytes', sSub),
    });
    state = sSub;

    const sShift = shiftRows(state, false);
    push({
      phase: 5,
      title: 'Round 10 — ShiftRows',
      sub: 'Final round · shift left (0, 1, 2, 3)',
      theory: 'تُطبّق ShiftRows للمرة الأخيرة بتدوير الصفوف نحو اليسار بمقدار 0 و 1 و 2 و 3 بايت.',
      detail: (f) => `Row ${f}: shifted left by ${f} byte${f === 1 ? '' : 's'}`,
      frames: 4,
      frameMs: 850,
      sound: 'swap',
      view: { kind: 'shift', round: 10, inv: false, before: state, after: sShift },
      preview: pvBytes('Round 10 · after ShiftRows', sShift),
    });
    state = sShift;

    const sArk = addRoundKey(state, roundKeys[10]);
    push({
      phase: 5,
      title: 'Round 10 — AddRoundKey (K10)',
      sub: 'Final XOR produces the ciphertext',
      theory: 'آخر عملية XOR مع المفتاح الفرعي الأخير K10 — الناتج مباشرةً هو النص المشفر (128 بت / 16 بايت).',
      detail: (f) => {
        const i = f * 4;
        return `Col ${f}: ${state.slice(i, i + 4).map(hex2).join(' ')} ⊕ ${roundKeys[10].slice(i, i + 4).map(hex2).join(' ')} = ${sArk.slice(i, i + 4).map(hex2).join(' ')}`;
      },
      frames: 4,
      frameMs: 800,
      sound: 'tick',
      view: { kind: 'ark', round: 10, keyIdx: 10, before: state, roundKey: roundKeys[10], after: sArk },
      preview: pvBytes('AES-128 Ciphertext', sArk),
    });
    state = sArk;
  } else {
    const sShift = shiftRows(state, true);
    push({
      phase: 5,
      title: 'Round 10 — InvShiftRows',
      sub: 'Final decrypt round (no InvMixColumns)',
      theory: 'الجولة العاشرة والأخيرة في فك التشفير تبدأ بـ InvShiftRows (بدون InvMixColumns) لتقابل الجولة الأخيرة من التشفير.',
      detail: (f) => `Row ${f}: shifted right by ${f} byte${f === 1 ? '' : 's'}`,
      frames: 4,
      frameMs: 850,
      sound: 'swap',
      view: { kind: 'shift', round: 10, inv: true, before: state, after: sShift },
      preview: pvBytes('Round 10 · after InvShiftRows', sShift),
    });
    state = sShift;

    const sSub = subBytes(state, true);
    push({
      phase: 5,
      title: 'Round 10 — InvSubBytes',
      sub: 'Final Inverse S-Box substitution',
      theory: 'تُطبّق InvSubBytes لإلغاء آخر استبدال S-Box.',
      detail: (f) => `Col ${f}: ${state.slice(f * 4, f * 4 + 4).map(hex2).join(' ')} → ${sSub.slice(f * 4, f * 4 + 4).map(hex2).join(' ')}`,
      frames: 4,
      frameMs: 700,
      sound: 'tick',
      view: { kind: 'sub', round: 10, inv: true, before: state, after: sSub, perByte: false },
      preview: pvBytes('Round 10 · after InvSubBytes', sSub),
    });
    state = sSub;

    const sArk = addRoundKey(state, roundKeys[0]);
    push({
      phase: 5,
      title: 'Round 10 — AddRoundKey (K0)',
      sub: 'Final XOR recovers the plaintext',
      theory: 'آخر عملية XOR مع المفتاح الفرعي الأول K0 — الناتج مباشرةً هو النص الأصلي المسترجع (128 بت / 16 بايت).',
      detail: (f) => {
        const i = f * 4;
        return `Col ${f}: ${state.slice(i, i + 4).map(hex2).join(' ')} ⊕ ${roundKeys[0].slice(i, i + 4).map(hex2).join(' ')} = ${sArk.slice(i, i + 4).map(hex2).join(' ')}`;
      },
      frames: 4,
      frameMs: 800,
      sound: 'tick',
      view: { kind: 'ark', round: 10, keyIdx: 0, before: state, roundKey: roundKeys[0], after: sArk },
      preview: pvBytes('AES-128 Recovered Plaintext', sArk),
    });
    state = sArk;
  }

  /* ---- 6. Final Output ---- */
  const decodedText = isDec
    ? state.filter((b) => b >= 32 && b < 127).map((b) => String.fromCharCode(b)).join('')
    : undefined;
  const finalView: FinalView = {
    kind: 'final',
    label: `AES-128 ${outName} (128-bit block)`,
    hex: bytesToHex(state),
    bin: bitsToStr(bytesToBits(state)),
    text: decodedText || undefined,
    base64: toBase64(state),
    lines: [
      { label: inName, value: bytesToHex(input, ' ') },
      { label: 'Key (128-bit)', value: bytesToHex(key, ' ') },
      { label: 'Mode', value: isDec ? 'Decrypt (K10 → K0)' : 'Encrypt (K0 → K10)' },
      { label: 'Rounds', value: '10 rounds (4×4 state)' },
    ],
  };

  push({
    phase: 6,
    title: `Final ${outName}`,
    sub: isDec ? 'AES-128 decryption complete' : 'AES-128 block complete',
    theory: isDec
      ? 'اكتمل فك التشفير بخوارزمية AES-128! يمكنك الآن التحقق من مطابقة النص المسترجع مع النص الأصلي.'
      : 'اكتمل التشفير بخوارزمية AES-128! اضغط Use Output في الشريط العلوي لتجربة فك التشفير بنفس المفتاح واسترجاع النص الأصلي كاملاً.',
    frames: 1,
    frameMs: 3000,
    sound: 'none',
    view: finalView,
    preview: pvBytes(`${outName} (AES-128)`, state, undefined, (bit) => {
      const bi = Math.floor(bit / 8);
      return `byte ${bi}  →  State[row ${bi % 4}, col ${Math.floor(bi / 4)}]`;
    }),
  });

  return {
    algo: 'aes',
    phases: AES_PHASES,
    steps,
    notes,
    result: {
      label: outName,
      hex: bytesToHex(state),
      bin: bitsToStr(bytesToBits(state)),
      text: decodedText,
    },
  };
}
