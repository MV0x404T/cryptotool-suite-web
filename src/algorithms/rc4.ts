// RC4 — pure algorithm logic (KSA + PRGA) with full state snapshots per iteration.
import type { AlgoRun, AlgoStep, CipherMode, FinalView, FlowNode, OverviewView, Phase } from './types';
import { bytesToBits, bitsToStr, bytesToHex, toBase64 } from './bits';

export const RC4_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'ksa', label: 'KSA — Key Scheduling' },
  { id: 'prga', label: 'PRGA — Keystream & XOR' },
  { id: 'final', label: 'Final Ciphertext' },
];

export interface Rc4InitView { kind: 'ksa-init'; keyBytes: number[] }
export interface Rc4KsaView {
  kind: 'ksa'; keyBytes: number[];
  its: { i: number; j: number; si: number; sj: number; ki: number }[];
  snaps: Uint8Array[]; init: Uint8Array;
}
export interface Rc4PrgaView {
  kind: 'prga'; plain: number[]; cipher: number[];
  rows: { i: number; j: number; t: number; k: number; si: number; sj: number }[];
  snaps: Uint8Array[]; start: Uint8Array;
}
export type Rc4View = OverviewView | FinalView | Rc4InitView | Rc4KsaView | Rc4PrgaView;

export function rc4Quick(key: number[], data: number[]): number[] {
  const k = key.length ? key : [0];
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + k[i % k.length]) & 255;
    const t = S[i]; S[i] = S[j]; S[j] = t;
  }
  let a = 0; j = 0;
  return data.map((byte) => {
    a = (a + 1) & 255;
    j = (j + S[a]) & 255;
    const t = S[a]; S[a] = S[j]; S[j] = t;
    return byte ^ S[(S[a] + S[j]) & 255];
  });
}

export function runRC4(plainIn: number[], keyIn: number[], mode: CipherMode = 'encrypt'): AlgoRun<Rc4View> {
  const isDec = mode === 'decrypt';
  const inName = isDec ? 'Ciphertext' : 'Plaintext';
  const outName = isDec ? 'Plaintext' : 'Ciphertext';
  const notes: string[] = [];
  let key = keyIn.slice(0, 256);
  if (!key.length) { key = [0]; notes.push('المفتاح فارغ: تم استخدام بايت صفري واحد.'); }
  let plain = plainIn;
  if (plain.length > 24) { plain = plain.slice(0, 24); notes.push('تم استخدام أول 24 بايت من النص لتبقى الأنيميشن مقروءة.'); }
  if (!plain.length) notes.push('النص فارغ: لا توجد بايتات لمرحلة PRGA.');

  const steps: AlgoStep<Rc4View>[] = [];
  const push = (s: AlgoStep<Rc4View>) => steps.push(s);

  /* KSA */
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  const init = S.slice();
  const its: Rc4KsaView['its'] = [];
  const ksaSnaps: Uint8Array[] = [];
  let j = 0;
  for (let i = 0; i < 256; i++) {
    const ki = key[i % key.length];
    j = (j + S[i] + ki) & 255;
    its.push({ i, j, si: S[i], sj: S[j], ki });
    const t = S[i]; S[i] = S[j]; S[j] = t;
    ksaSnaps.push(S.slice());
  }

  /* PRGA */
  const rows: Rc4PrgaView['rows'] = [];
  const prgaSnaps: Uint8Array[] = [];
  const cipher: number[] = [];
  const start = S.slice();
  let pi = 0; let pj = 0;
  for (const byte of plain) {
    pi = (pi + 1) & 255;
    pj = (pj + S[pi]) & 255;
    const si = S[pi]; const sj = S[pj];
    const t0 = S[pi]; S[pi] = S[pj]; S[pj] = t0;
    const t = (S[pi] + S[pj]) & 255;
    const k = S[t];
    rows.push({ i: pi, j: pj, t, k, si, sj });
    prgaSnaps.push(S.slice());
    cipher.push(byte ^ k);
  }

  const nodes: FlowNode[] = [
    { id: 'key', label: 'Key', sub: `${key.length} bytes`, x: 80, y: 60, tone: 'a2' },
    { id: 'init', label: 'S = 0…255', sub: 'init', x: 250, y: 60, tone: 'a2' },
    { id: 'ksa', label: 'KSA', sub: '256 swaps', x: 420, y: 60, tone: 'a4' },
    { id: 'prga', label: 'PRGA', sub: 'keystream', x: 590, y: 60, tone: 'a4' },
    { id: 'pt', label: inName, sub: `${plain.length} bytes`, x: 590, y: 200, tone: 'a1' },
    { id: 'xor', label: '⊕ XOR', sub: 'byte by byte', x: 760, y: 130, tone: 'a5' },
    { id: 'ct', label: outName, sub: `${plain.length} bytes`, x: 760, y: 235, tone: 'a3' },
  ];
  const edges: [string, string][] = [['key', 'init'], ['init', 'ksa'], ['ksa', 'prga'], ['prga', 'xor'], ['pt', 'xor'], ['xor', 'ct']];
  push({
    phase: 0, title: `Overview — RC4${isDec ? ' (Decrypt)' : ''}`,
    theory:
      'RC4 تشفير تدفقي (Stream Cipher): يولّد تدفقاً شبه عشوائي من البايتات (Keystream) من المفتاح، ثم يُجمع كل بايت منه مع بايت النص الأصلي بعملية XOR. له مرحلتان: KSA لخلط مصفوفة S (256 بايت) باستخدام المفتاح، وPRGA الذي يستخرج بايتاً من التدفق لكل بايت من النص. ملاحظة: RC4 لم يعد آمناً (انحياز في بدايات التدفق) ويُستخدم هنا للتعلّم فقط.',
    frames: 1, frameMs: 4000,
    view: {
      kind: 'overview', nodes, edges, height: 290,
      info: [{ label: 'Key', value: bytesToHex(key, ' ') }, { label: inName, value: bytesToHex(plain, ' ') || '(empty)' }],
    },
    preview: { label: inName, hex: bytesToHex(plain), bin: bitsToStr(bytesToBits(plain)) },
  });

  push({
    phase: 1, title: 'KSA — Initialize S', sub: 'S[i] = i , i = 0…255',
    theory: 'تهيئة KSA: نملأ المصفوفة S بالقيم 0…255 بالترتيب (تبديلة محايدة)، ونكرّر بايتات المفتاح K دورياً لتغطي 256 موضعاً: K[i mod len]. المفتاح المستخدم أعلاه بالـ Hex.',
    frames: 1, frameMs: 2600, sound: 'none',
    view: { kind: 'ksa-init', keyBytes: key },
    preview: { label: 'S (first 16 bytes)', hex: bytesToHex(init.slice(0, 16)), bin: bitsToStr(bytesToBits(init.slice(0, 16))) },
  });
  push({
    phase: 1, title: 'KSA — Scrambling S', sub: '256 iterations · swap(S[i], S[j])',
    theory: 'الخلط: j = 0، ثم لكل i من 0 إلى 255: j = (j + S[i] + K[i mod len]) mod 256 ثم نبدّل S[i] مع S[j]. المؤشر i (سماوي) يمشي بالترتيب، والمؤشر j (بنفسجي) يقفز حسب المفتاح؛ والخليتان المتبادلتان تنزلقان إلى مكان بعضهما. كل ضغطة تنفّذ تكراراً واحداً.',
    detail: (f) => { const t = its[f]; return `i=${t.i}, j=(j+${t.si}+${t.ki}) mod 256 = ${t.j} ⇒ swap(S[${t.i}], S[${t.j}])`; },
    frames: 256, frameMs: 70, sound: 'tick',
    view: { kind: 'ksa', keyBytes: key, its, snaps: ksaSnaps, init },
    preview: { label: 'S state (first 16 bytes)', hex: bytesToHex(S.slice(0, 16)), bin: bitsToStr(bytesToBits(Array.from(S.slice(0, 16)))) },
  });

  if (plain.length) {
    push({
      phase: 2, title: `PRGA — Keystream ⊕ ${inName}`, sub: `${plain.length} bytes`,
      theory: 'PRGA: لكل بايت من النص: i = (i+1) mod 256؛ j = (j + S[i]) mod 256؛ نبدّل S[i] وS[j]؛ ثم بايت التدفق K = S[(S[i] + S[j]) mod 256]. يخرج K من المصفوفة (خلية مضيئة) ويطير إلى جدول XOR ليُجمع مع بايت النص: C = P ⊕ K.',
      detail: (f) => { const r = rows[f]; return `i=${r.i}, j=${r.j}, t=(S[i]+S[j]) mod 256=${r.t}, K=${r.k} ⇒ ${isDec ? 'P' : 'C'} = ${plain[f]} ⊕ ${r.k} = ${cipher[f]}`; },
      frames: plain.length, frameMs: 1700, sound: 'tick',
      view: { kind: 'prga', plain, cipher, rows, snaps: prgaSnaps, start },
      preview: { label: `${outName} (so far)`, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)), progress: 8, origin: (b) => `byte ${Math.floor(b / 8)}:  ${inName[0]}[${Math.floor(b / 8)}] ⊕ K[${Math.floor(b / 8)}]` },
    });
  }

  const decodedText = isDec
    ? cipher.filter((b) => b >= 32 && b < 127).map((b) => String.fromCharCode(b)).join('')
    : undefined;
  push({
    phase: 3, title: `Final ${outName}`, sub: isDec ? 'RC4 decryption complete' : 'RC4 complete',
    theory: 'النص المشفر = النص الأصلي ⊕ Keystream. فك التشفير هو نفس العملية تماماً: نولّد نفس الـ Keystream من نفس المفتاح ونطبّق XOR مرة أخرى. تحذير: لا تستخدم نفس المفتاح مرتين أبداً (Key Reuse).',
    frames: 1, frameMs: 3000, sound: 'none',
    view: {
      kind: 'final', label: `RC4 ${outName}`, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)),
      text: decodedText || undefined,
      base64: cipher.length ? toBase64(cipher) : '',
      lines: [{ label: 'Mode', value: isDec ? 'Decrypt (same Keystream XOR)' : 'Encrypt' }, { label: 'Key', value: bytesToHex(key, ' ') }, { label: 'Keystream', value: bytesToHex(rows.map((r) => r.k), ' ') }],
    },
    preview: { label: `${outName} (RC4)`, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)), origin: (b) => `byte ${Math.floor(b / 8)}  =  ${inName[0]}[${Math.floor(b / 8)}] ⊕ K[${Math.floor(b / 8)}]` },
  });

  return { algo: 'rc4', phases: RC4_PHASES, steps, notes, result: { label: outName, hex: bytesToHex(cipher), bin: bitsToStr(bytesToBits(cipher)), text: decodedText } };
}
