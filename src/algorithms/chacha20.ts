// ChaCha20 — pure algorithm logic (RFC 8439 layout: 4 constants, 8 key words, 1 counter, 3 nonce words).
import type { AlgoRun, AlgoStep, CipherMode, FinalView, FlowNode, OverviewView, Phase, Preview } from './types';
import { bytesToHex, hex8, padBytes, rotl32, wordsToBits, bitsToStr, bytesToBits, toBase64 } from './bits';

export const CHACHA_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'state', label: 'Setup 4×4 State' },
  { id: 'rounds', label: '20 ARX Rounds' },
  { id: 'add', label: 'Add Original State' },
  { id: 'serialize', label: 'Serialize Keystream' },
  { id: 'xor', label: 'XOR with Plaintext' },
  { id: 'final', label: 'Final Ciphertext' },
];

export type ChaGroup = 'const' | 'key' | 'ctr' | 'nonce';
export interface ChaStateView { kind: 'state'; words: number[]; groups: ChaGroup[] }
export interface ChaOp { type: 'add' | 'xor' | 'rot'; text: string; t: number; s: number; before: number; operand: number; after: number; n: number }
export interface ChaQrView {
  kind: 'qr'; round: number; rtype: 'column' | 'diagonal'; qr: number; idx: number[];
  before: number[]; lines: { ops: ChaOp[]; state: number[] }[];
}
export interface ChaAddView { kind: 'add'; work: number[]; init: number[]; out: number[] }
export interface ChaSerializeView { kind: 'serialize'; out: number[]; bytes: number[] }
export interface ChaXorView { kind: 'xor'; plain: number[]; ks: number[]; cipher: number[] }
export type ChaView = OverviewView | FinalView | ChaStateView | ChaQrView | ChaAddView | ChaSerializeView | ChaXorView;

export const CONST = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574];
const GROUPS: ChaGroup[] = ['const', 'const', 'const', 'const', 'key', 'key', 'key', 'key', 'key', 'key', 'key', 'key', 'ctr', 'nonce', 'nonce', 'nonce'];

const le32 = (b: number[], o: number) => ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0);

export function deriveNonce(keyText: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < keyText.length; i++) { h ^= keyText.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const out: number[] = [];
  let x = h || 0x9e3779b9;
  for (let i = 0; i < 12; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; out.push(x & 255); }
  return out;
}

export function initialState(key32: number[], counter: number, nonce12: number[]): number[] {
  const s = CONST.slice();
  for (let i = 0; i < 8; i++) s.push(le32(key32, i * 4));
  s.push(counter >>> 0);
  for (let i = 0; i < 3; i++) s.push(le32(nonce12, i * 4));
  return s;
}

const QR_SPEC: ['add' | 'xor' | 'rot', number, number][][] = [
  [['add', 0, 1], ['xor', 3, 0], ['rot', 3, 16]],
  [['add', 2, 3], ['xor', 1, 2], ['rot', 1, 12]],
  [['add', 0, 1], ['xor', 3, 0], ['rot', 3, 8]],
  [['add', 2, 3], ['xor', 1, 2], ['rot', 1, 7]],
];
const NAMES = ['a', 'b', 'c', 'd'];

function quarterRound(s: number[], idx: number[]): { ops: ChaOp[]; state: number[] }[] {
  const lines: { ops: ChaOp[]; state: number[] }[] = [];
  for (const spec of QR_SPEC) {
    const ops: ChaOp[] = [];
    for (const [type, t, o] of spec) {
      const before = s[idx[t]];
      let operand = 0; let after = 0; let text = ''; let n = 0;
      if (type === 'add') { operand = s[idx[o]]; after = (before + operand) >>> 0; text = `${NAMES[t]} += ${NAMES[o]}`; }
      else if (type === 'xor') { operand = s[idx[o]]; after = (before ^ operand) >>> 0; text = `${NAMES[t]} ^= ${NAMES[o]}`; }
      else { n = o; after = rotl32(before, n); text = `${NAMES[t]} <<<= ${n}`; }
      s[idx[t]] = after;
      ops.push({ type, text, t, s: type === 'rot' ? t : o, before, operand, after, n });
    }
    lines.push({ ops, state: s.slice() });
  }
  return lines;
}

export const COLS = [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]];
export const DIAG = [[0, 5, 10, 15], [1, 6, 11, 12], [2, 7, 8, 13], [3, 4, 9, 14]];

export function chachaBlockQuick(key32: number[], counter: number, nonce12: number[]): number[] {
  const init = initialState(key32, counter, nonce12);
  const s = init.slice();
  for (let r = 0; r < 20; r++) for (const idx of r % 2 === 0 ? COLS : DIAG) quarterRound(s, idx);
  const out: number[] = [];
  for (let i = 0; i < 16; i++) { const v = (s[i] + init[i]) >>> 0; out.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255); }
  return out;
}

const pvWords = (label: string, w: number[], progress?: number): Preview => ({ label, hex: w.map(hex8).join(''), bin: bitsToStr(wordsToBits(w)), progress });

export function runChaCha20(plainIn: number[], keyIn: number[], keyText: string, mode: CipherMode = 'encrypt'): AlgoRun<ChaView> {
  const isDec = mode === 'decrypt';
  const inName = isDec ? 'Ciphertext' : 'Plaintext';
  const outName = isDec ? 'Plaintext' : 'Ciphertext';
  const notes: string[] = [];
  let plain = plainIn;
  if (plain.length > 64) { plain = plain.slice(0, 64); notes.push('تم استخدام أول 64 بايت (كتلة Keystream واحدة).'); }
  if (keyIn.length > 32) notes.push('المفتاح أطول من 32 بايت: تم القص.');
  if (keyIn.length < 32) notes.push('المفتاح أقصر من 32 بايت (256 بت): تمت إضافة أصفار للإكمال.');
  const key = padBytes(keyIn, 32);
  const nonce = deriveNonce(keyText);
  notes.push('الـ Nonce مشتق تلقائياً من الـ Seed، وقيمة العدّاد Counter تساوي 1.');
  const init = initialState(key, 1, nonce);

  const steps: AlgoStep<ChaView>[] = [];
  const push = (s: AlgoStep<ChaView>) => steps.push(s);

  const nodes: FlowNode[] = [
    { id: 'const', label: 'Constants', sub: '"expand 32-byte k"', x: 85, y: 50, w: 140, tone: 'a2' },
    { id: 'key', label: 'Key 256-bit', sub: '8 words', x: 85, y: 130, tone: 'a1' },
    { id: 'nonce', label: 'Counter ‖ Nonce', sub: '1 + 3 words', x: 85, y: 210, w: 130, tone: 'a4' },
    { id: 'state', label: '4×4 State', sub: '16 × 32 bit', x: 290, y: 130, tone: 'a2' },
    { id: 'rounds', label: '20 Rounds', sub: 'ARX quarter-rounds', x: 480, y: 130, w: 130, tone: 'a4' },
    { id: 'add', label: '+ Initial', sub: 'word-wise add', x: 660, y: 130, tone: 'a5' },
    { id: 'ks', label: 'Keystream', sub: '64 bytes', x: 820, y: 80, tone: 'a3' },
    { id: 'ct', label: `⊕ ${inName}`, sub: `= ${outName}`, x: 820, y: 200, tone: 'a3' },
  ];
  const edges: [string, string][] = [['const', 'state'], ['key', 'state'], ['nonce', 'state'], ['state', 'rounds'], ['rounds', 'add'], ['add', 'ks'], ['ks', 'ct']];
  push({
    phase: 0, title: `Overview — ChaCha20${isDec ? ' (Decrypt)' : ''}`,
    theory: 'ChaCha20 تشفير تدفقي (Stream Cipher) صممه Daniel J. Bernstein ويعتمد على ثلاث عمليات فقط: الجمع (Add) والإزاحة الدائرية (Rotate) وXOR — أي ARX — لذلك هو سريع ومقاوم لهجمات التوقيت. تُبنى حالة 4×4 من كلمات 32 بت (ثوابت + مفتاح 256 بت + عدّاد + Nonce)، ثم تُطبَّق 20 جولة (10 أزواج: عمودية وقطرية)، وتُجمع النتيجة مع الحالة الأصلية لتعطي 64 بايت Keystream تُجمع بـ XOR مع النص.',
    frames: 1, frameMs: 4200,
    view: {
      kind: 'overview', nodes, edges, height: 270,
      info: [{ label: 'Key (32 bytes)', value: bytesToHex(key, ' ') }, { label: 'Nonce (12 bytes)', value: bytesToHex(nonce, ' ') }, { label: 'Counter', value: '1' }],
    },
    preview: pvWords('Initial state (512-bit)', init),
  });

  push({
    phase: 1, title: 'Setup the 4×4 State Matrix', sub: 'constants · key · counter · nonce',
    theory: 'نبني مصفوفة الحالة 4×4 (16 كلمة × 32 بت): الصف الأول 4 ثوابت تمثل النص "expand 32-byte k"، ثم 8 كلمات للمفتاح (Little-Endian)، ثم عدّاد الكتلة (32 بت)، ثم 3 كلمات للـ Nonce. كل ضغطة تملأ مجموعة بلون خاص.',
    detail: (f) => ['الثوابت (Constants)', 'المفتاح (Key)', 'العدّاد (Counter)', 'الـ Nonce'][f],
    frames: 4, frameMs: 1500, sound: 'tick',
    view: { kind: 'state', words: init, groups: GROUPS },
    preview: pvWords('Initial state (512-bit)', init),
  });

  const s = init.slice();
  for (let r = 1; r <= 20; r++) {
    const rtype = r % 2 === 1 ? 'column' : 'diagonal';
    const set = rtype === 'column' ? COLS : DIAG;
    set.forEach((idx, qi) => {
      const before = s.slice();
      const lines = quarterRound(s, idx);
      push({
        phase: 2, title: `Round ${r} · ${rtype === 'column' ? 'Column' : 'Diagonal'} · QR ${qi + 1}/4`,
        sub: `Round ${r}/20 · QR(${idx.join(',')})`,
        theory: `Quarter Round على الخلايا (${idx.join(', ')}) — ${rtype === 'column' ? 'جولة عمودية' : 'جولة قطرية'}. يُنفَّذ على المتغيرات a,b,c,d أربعة أسطر ARX: a+=b; d^=a; d<<<=16 ثم c+=d; b^=c; b<<<=12 ثم a+=b; d^=a; d<<<=8 ثم c+=d; b^=c; b<<<=7. تُضاء الخلايا الأربع المتأثرة وتتحدث قيمها بالـ Hex مباشرةً. كل ضغطة = سطر واحد (3 عمليات).`,
        detail: (f) => `السطر ${f + 1}: ${lines[f].ops.map((o) => o.text).join(' ; ')}`,
        frames: 4, frameMs: 1500, sound: 'tick',
        view: { kind: 'qr', round: r, rtype, qr: qi, idx, before, lines },
        preview: pvWords(`State after Round ${r} QR ${qi + 1}`, s),
      });
    });
  }
  const work = s.slice();
  const out = work.map((v, i) => (v + init[i]) >>> 0);
  push({
    phase: 3, title: 'Add the original state', sub: 'out[i] = work[i] + init[i]  (mod 2³²)',
    theory: 'بعد الجولات العشرين نجمع (mod 2³²) كل كلمة من الحالة المحسوبة مع نظيرتها من الحالة الأصلية قبل الجولات. هذه الخطوة تجعل الدالة غير قابلة للعكس (لولاها لأمكن عكس الجولات واستنتاج المفتاح).',
    frames: 1, frameMs: 2800, sound: 'none',
    view: { kind: 'add', work, init, out },
    preview: pvWords('State + Initial (512-bit)', out),
  });
  const ksBytes: number[] = [];
  for (const v of out) ksBytes.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
  push({
    phase: 4, title: 'Serialize → 64-byte Keystream', sub: 'little-endian words → bytes',
    theory: 'نحوّل الكلمات الـ16 إلى 64 بايت بترتيب Little-Endian (البايت الأقل أهمية أولاً). هذه هي كتلة الـ Keystream الأولى. لتشفير نص أطول يُزاد العدّاد بمقدار 1 وتُكرّر العملية.',
    frames: 1, frameMs: 2800, sound: 'none',
    view: { kind: 'serialize', out, bytes: ksBytes },
    preview: { label: 'Keystream (64 bytes)', hex: bytesToHex(ksBytes), bin: bitsToStr(bytesToBits(ksBytes)) },
  });
  const ks = ksBytes.slice(0, plain.length);
  const cipher = plain.map((b, i) => b ^ ks[i]);
  if (plain.length) {
    push({
      phase: 5, title: `XOR ${inName} ⊕ Keystream`, sub: `${plain.length} bytes`,
      theory: 'نجمع كل بايت من النص مع بايت الـ Keystream المقابل بعملية XOR: C[i] = P[i] ⊕ KS[i]. فك التشفير هو نفس العملية بنفس المفتاح والـ Nonce. تنبيه: لا تعيد استخدام نفس (المفتاح، Nonce) أبداً.',
      detail: (f) => `${outName[0]}[${f}] = ${plain[f].toString(16).padStart(2, '0')} ⊕ ${ks[f].toString(16).padStart(2, '0')} = ${cipher[f].toString(16).padStart(2, '0')}`,
      frames: plain.length, frameMs: 700, sound: 'tick',
      view: { kind: 'xor', plain, ks, cipher },
      preview: { label: `${outName} (so far)`, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)), progress: 8, origin: (b) => `byte ${Math.floor(b / 8)}  =  ${inName[0]} ⊕ KS[${Math.floor(b / 8)}]` },
    });
  }
  const decodedText = isDec
    ? cipher.filter((b) => b >= 32 && b < 127).map((b) => String.fromCharCode(b)).join('')
    : undefined;
  push({
    phase: 6, title: `Final ${outName}`, sub: isDec ? 'ChaCha20 decryption complete' : 'ChaCha20 complete',
    theory: 'اكتمل التشفير: النص المشفر = النص الأصلي ⊕ Keystream. مرّر الماوس فوق أي بايت من الناتج لتحديد عمود XOR الذي جاء منه.',
    frames: 1, frameMs: 3000, sound: 'none',
    view: {
      kind: 'final', label: `ChaCha20 ${outName}`, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)),
      text: decodedText || undefined,
      base64: cipher.length ? toBase64(cipher) : '',
      lines: [{ label: 'Mode', value: isDec ? 'Decrypt (same Keystream XOR)' : 'Encrypt' }, { label: 'Nonce', value: bytesToHex(nonce, ' ') }, { label: 'Counter', value: '1' }],
    },
    preview: { label: `${outName} (ChaCha20)`, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)), origin: (b) => `byte ${Math.floor(b / 8)}  =  ${inName[0]}[${Math.floor(b / 8)}] ⊕ KS[${Math.floor(b / 8)}]` },
  });

  return { algo: 'chacha20', phases: CHACHA_PHASES, steps, notes, result: { label: outName, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)), text: decodedText } };
}
