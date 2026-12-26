// Diffie-Hellman Key Exchange — pure algorithm logic using BigInt (educational only).
import type { AlgoRun, AlgoStep, FinalView, FlowNode, OverviewView, Phase } from './types';
import { bitsToStr } from './bits';
import { isPrime, modpow } from './rsa';

export const DH_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'params', label: 'Public Params (p, g)' },
  { id: 'secrets', label: 'Private Keys (a, b)' },
  { id: 'pubkeys', label: 'Public Keys (A, B)' },
  { id: 'exchange', label: 'Channel Exchange' },
  { id: 'shared', label: 'Shared Secret (S)' },
  { id: 'final', label: 'Final Secret' },
];

export interface DhTraceRow { bit: string; sq: string; mul?: string; k: string; res: string }
export interface DhParamsView {
  kind: 'params';
  p: string; g: string;
  fromSeed: boolean; seedNote: string;
  pCheck: string;
  gOrder: string;
  isPrimitive: boolean;
}
export interface DhSecretsView {
  kind: 'secrets';
  a: string; b: string; p: string; fromPlain: boolean;
}
export interface DhPowView {
  kind: 'pow';
  actor: 'Alice' | 'Bob';
  label: string;
  base: string;
  exp: string;
  expName: string;
  mod: string;
  result: string;
  resultName: string;
  ebits: string;
  trace: DhTraceRow[];
  tone: 'a1' | 'a2' | 'a3';
}
export interface DhExchangeView {
  kind: 'exchange';
  p: string; g: string;
  A: string; B: string;
}
export interface DhVerifyView {
  kind: 'verify';
  p: string; g: string;
  a: string; b: string;
  A: string; B: string;
  sA: string; sB: string;
  ok: boolean;
}
export type DhView = OverviewView | FinalView | DhParamsView | DhSecretsView | DhPowView | DhExchangeView | DhVerifyView;

/* ---------------- math helpers ---------------- */
const SAFE_PRIMES: [bigint, bigint][] = [
  [23n, 5n], [29n, 2n], [37n, 2n], [47n, 5n], [59n, 2n],
  [83n, 2n], [107n, 2n], [167n, 5n], [227n, 2n], [263n, 5n],
  [383n, 5n], [479n, 13n], [503n, 5n], [719n, 11n], [839n, 11n],
];

const fnv = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
};

function orderOf(g: bigint, p: bigint): bigint | null {
  if (p > 5000n) return null;
  let cur = g % p;
  for (let k = 1n; k < p; k++) {
    if (cur === 1n) return k;
    cur = (cur * g) % p;
  }
  return p - 1n;
}

export function deriveDhParams(keyText: string): { p: bigint; g: bigint; fromSeed: boolean; note: string } {
  const nums = keyText.split(/[^0-9]+/).filter(Boolean);
  if (nums.length >= 2 && nums[0].length <= 18 && nums[1].length <= 18) {
    const p = BigInt(nums[0]);
    const g = BigInt(nums[1]);
    if (p >= 5n && isPrime(p) && g >= 2n && g < p) {
      return { p, g, fromSeed: false, note: 'p and g taken from the key field.' };
    }
  }
  const h = fnv(keyText || '23,5');
  const [p, g] = SAFE_PRIMES[h % SAFE_PRIMES.length];
  return {
    p, g, fromSeed: true,
    note: nums.length >= 2
      ? 'Input values are not a valid prime p ≥ 5 with 2 ≤ g < p: derived (p, g) from seed.'
      : 'Expected format "p,g" (prime p, base g). Derived (p, g) from seed automatically.',
  };
}

function deriveSecrets(plain: number[], p: bigint): { a: bigint; b: bigint; fromPlain: boolean } {
  const max = p - 2n;
  const span = max >= 2n ? max - 1n : 1n;
  const txt = plain.map((c) => String.fromCharCode(c)).join('');
  const parts = txt.split(/[^0-9]+/).filter(Boolean);
  if (parts.length >= 2 && parts[0].length <= 18 && parts[1].length <= 18) {
    const rawA = BigInt(parts[0]);
    const rawB = BigInt(parts[1]);
    if (rawA >= 2n && rawA < p - 1n && rawB >= 2n && rawB < p - 1n) {
      return { a: rawA, b: rawB, fromPlain: true };
    }
  }
  let h1 = 2166136261;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < plain.length; i++) {
    h1 ^= plain[i]; h1 = Math.imul(h1, 16777619) >>> 0;
    h2 ^= (plain[i] + i * 31) & 0xff; h2 = Math.imul(h2, 2246822519) >>> 0;
  }
  const a = 2n + (BigInt(h1 >>> 0) % span);
  let b = 2n + (BigInt(h2 >>> 0) % span);
  if (b === a && span > 1n) b = 2n + ((b - 2n + 1n) % span);
  return { a, b, fromPlain: false };
}

function modTrace(base: bigint, exp: bigint, mod: bigint): { trace: DhTraceRow[]; res: bigint } {
  const ebits = exp.toString(2);
  let r = 1n;
  let k = 0n;
  const trace: DhTraceRow[] = [];
  for (const bit of ebits) {
    const sq = (r * r) % mod;
    k = k * 2n;
    let res = sq;
    let mul: string | undefined;
    if (bit === '1') { res = (sq * base) % mod; mul = res.toString(); k += 1n; }
    trace.push({ bit, sq: sq.toString(), mul, k: k.toString(), res: res.toString() });
    r = res;
  }
  return { trace, res: r };
}

const bitLen = (n: bigint) => Math.max(8, Math.ceil(n.toString(2).length / 8) * 8);

/** Fast path (no steps) for benchmarks. */
export function dhQuick(keyText: string): number[] {
  const { p, g } = deriveDhParams(keyText);
  const a = 6n % (p - 2n) + 2n;
  const b = 15n % (p - 2n) + 2n;
  const A = modpow(g, a, p);
  const B = modpow(g, b, p);
  const s = modpow(B, a, p);
  const _ = modpow(A, b, p);
  void _;
  const hex = s.toString(16).padStart(Math.ceil(bitLen(p) / 4), '0');
  const out: number[] = [];
  for (let i = 0; i < hex.length; i += 2) out.push(parseInt(hex.slice(i, i + 2), 16));
  return out;
}

export function runDH(plainIn: number[], keyText: string): AlgoRun<DhView> {
  const notes: string[] = [];
  const pr = deriveDhParams(keyText);
  if (pr.fromSeed) notes.push(pr.note);
  const { p, g } = pr;
  const { a, b, fromPlain } = deriveSecrets(plainIn, p);
  if (!fromPlain && plainIn.length > 0) {
    notes.push('تم اشتقاق المفاتيح السرية (a, b) تلقائياً من النص المدخل. يمكنك كتابة رقمين مثل "6,15" لاختيارهما مباشرة.');
  }

  const w = Math.max(2, Math.ceil(p.toString(2).length / 8) * 2);
  const toHexW = (x: bigint) => x.toString(16).padStart(w, '0');
  const bitsOf = (hex: string) => hex.split('').map((h) => parseInt(h, 16).toString(2).padStart(4, '0')).join('');
  const pvNum = (label: string, hex: string, progress?: number) => ({ label, hex, bin: bitsOf(hex), progress });

  const ord = orderOf(g, p);
  const isPrimitive = ord === p - 1n;
  const pCheck = p < 10n ** 12n
    ? `لا يقبل القسمة على أي عدد حتى ⌊√${p}⌋ = ${Math.floor(Math.sqrt(Number(p)))} ⇒ أولي`
    : 'اختبار Miller–Rabin ⇒ أولي';

  const tA = modTrace(g, a, p);
  const tB = modTrace(g, b, p);
  const A = tA.res;
  const B = tB.res;

  const tSA = modTrace(B, a, p);
  const tSB = modTrace(A, b, p);
  const sA = tSA.res;
  const sB = tSB.res;
  const ok = sA === sB;

  const steps: AlgoStep<DhView>[] = [];
  const push = (s: AlgoStep<DhView>) => steps.push(s);

  const nodes: FlowNode[] = [
    { id: 'pg', label: 'Public (p, g)', sub: 'prime & base', x: 110, y: 135, w: 130, tone: 'a4' },
    { id: 'alice', label: 'Alice (a)', sub: 'A = g^a mod p', x: 320, y: 60, w: 140, tone: 'a1' },
    { id: 'bob', label: 'Bob (b)', sub: 'B = g^b mod p', x: 320, y: 210, w: 140, tone: 'a2' },
    { id: 'chan', label: 'Public Channel', sub: 'swap A ⇄ B', x: 540, y: 135, w: 140, tone: 'a5' },
    { id: 'sec', label: 'Shared Secret S', sub: 'B^a = A^b mod p', x: 760, y: 135, w: 150, tone: 'a3' },
  ];
  const edges: [string, string][] = [
    ['pg', 'alice'], ['pg', 'bob'],
    ['alice', 'chan'], ['bob', 'chan'],
    ['chan', 'sec'],
  ];

  push({
    phase: 0, title: 'Overview — Diffie-Hellman',
    theory: 'خوارزمية Diffie-Hellman لتبادل المفاتيح تسمح لطرفين (Alice و Bob) بالاتفاق على مفتاح سري مشترك S عبر قناة اتصال غير آمنة (مراقَبة) دون إرسال المفتاح نفسه أبداً. يعتمد أمانها على صعوبة مسألة اللوغاريتم المتقطع (Discrete Logarithm Problem): حساب A = g^a mod p سهل جداً، لكن استنتاج a من (p, g, A) صعب للغاية عند استخدام أعداد أولية كبيرة.',
    frames: 1, frameMs: 4000,
    view: {
      kind: 'overview', nodes, edges, height: 270,
      info: [
        { label: 'Public (p, g)', value: `p = ${p} , g = ${g}` },
        { label: 'Private keys (a, b)', value: `a = ${a} , b = ${b} (${fromPlain ? 'from input' : 'derived from seed'})` },
      ],
    },
    preview: pvNum('Public prime p (hex)', toHexW(p)),
  });

  push({
    phase: 1, title: 'Agree on public parameters (p, g)', sub: `p = ${p} , g = ${g}`,
    theory: `يتفق الطرفان علناً على عدد أولي p = ${p} وأساس g = ${g}. هذه القيم ليست سرية ويمكن لأي متنصّت (Eve) رؤيتها. ${ord ? (isPrimitive ? `القيمة g مولّد بدائي (Primitive Root) لأن رتبته ${ord} = p − 1، فيولّد كل القيم من 1 إلى ${p - 1n}.` : `رتبة g هي ${ord} (أقل من p − 1 = ${p - 1n})؛ يفضّل في التطبيقات الحقيقية استخدام مولّد بدائي لتغطية المجال كاملاً.`) : ''}`,
    frames: 1, frameMs: 2600, sound: 'none',
    view: {
      kind: 'params',
      p: p.toString(), g: g.toString(),
      fromSeed: pr.fromSeed, seedNote: pr.note,
      pCheck,
      gOrder: ord ? ord.toString() : '—',
      isPrimitive,
    },
    preview: pvNum('p ‖ g (hex)', toHexW(p) + toHexW(g)),
  });

  push({
    phase: 2, title: 'Choose secret private keys (a, b)', sub: `a = ${a} , b = ${b}`,
    theory: `تختار Alice عدداً سرياً عشوائياً a = ${a} لا تشاركه مع أحد أبداً، ويختار Bob عدداً سرياً عشوائياً b = ${b} لا يشاركه مع أحد أبداً. كلاهما في المدى [2, p − 2]. في هذا العرض التعليمي يمكنك كتابة قيمتين مثل "6,15" في خانة Plaintext لتجربة أرقامك بنفسك.`,
    frames: 1, frameMs: 2600, sound: 'none',
    view: { kind: 'secrets', a: a.toString(), b: b.toString(), p: p.toString(), fromPlain },
    preview: pvNum('p (public modulus)', toHexW(p)),
  });

  push({
    phase: 3, title: 'Alice computes public key A', sub: `A = g^a mod p = ${g}^${a} mod ${p} = ${A}`,
    theory: `تحسب Alice مفتاحها العام A = g^a mod p = ${g}^${a} mod ${p} باستخدام خوارزمية التربيع والضرب (Square-and-Multiply) على بتات الأس a = ${a.toString(2)}₂. في كل بت نربّع الناتج mod p، وإذا كان البت 1 نضرب في g mod p. النتيجة A = ${A} وهي آمنة للنشر.`,
    detail: (f) => { const t = tA.trace[f]; return `bit ${t.bit}: square → ${t.sq}${t.mul ? `, then × ${g} → ${t.mul}` : ''}   (prefix k = ${t.k})`; },
    frames: tA.trace.length, frameMs: 1400, sound: 'tick',
    view: {
      kind: 'pow', actor: 'Alice', label: 'Alice Public Key',
      base: g.toString(), exp: a.toString(), expName: 'a', mod: p.toString(),
      result: A.toString(), resultName: 'A', ebits: a.toString(2), trace: tA.trace, tone: 'a1',
    },
    preview: pvNum('Alice public A (hex)', toHexW(A)),
  });

  push({
    phase: 3, title: 'Bob computes public key B', sub: `B = g^b mod p = ${g}^${b} mod ${p} = ${B}`,
    theory: `بالتوازي، يحسب Bob مفتاحه العام B = g^b mod p = ${g}^${b} mod ${p} باستخدام نفس طريقة التربيع والضرب على بتات الأس b = ${b.toString(2)}₂. النتيجة B = ${B} وهي جاهزة للإرسال عبر القناة العامة.`,
    detail: (f) => { const t = tB.trace[f]; return `bit ${t.bit}: square → ${t.sq}${t.mul ? `, then × ${g} → ${t.mul}` : ''}   (prefix k = ${t.k})`; },
    frames: tB.trace.length, frameMs: 1400, sound: 'tick',
    view: {
      kind: 'pow', actor: 'Bob', label: 'Bob Public Key',
      base: g.toString(), exp: b.toString(), expName: 'b', mod: p.toString(),
      result: B.toString(), resultName: 'B', ebits: b.toString(2), trace: tB.trace, tone: 'a2',
    },
    preview: pvNum('A ‖ B (public keys)', toHexW(A) + toHexW(B)),
  });

  push({
    phase: 4, title: 'Exchange public keys over insecure channel', sub: `Alice sends A = ${A}  ⇄  Bob sends B = ${B}`,
    theory: `ترسل Alice القيمة A = ${A} إلى Bob، ويرسل Bob القيمة B = ${B} إلى Alice عبر قناة مكشوفة. أي متنصّت (Eve) يرى القيم الأربع (p=${p}, g=${g}, A=${A}, B=${B}) لكنه لا يعرف a ولا b. استنتاج a أو b يتطلب حل مسألة اللوغاريتم المتقطع الصعبة حسابياً.`,
    detail: (f) => (f === 0 ? `Alice → Bob: sending A = ${A}` : `Bob → Alice: sending B = ${B}   (Eve sees p, g, A, B only)`),
    frames: 2, frameMs: 2200, sound: 'swap',
    view: { kind: 'exchange', p: p.toString(), g: g.toString(), A: A.toString(), B: B.toString() },
    preview: pvNum('Channel: A ‖ B', toHexW(A) + toHexW(B)),
  });

  push({
    phase: 5, title: 'Alice computes shared secret S', sub: `S = B^a mod p = ${B}^${a} mod ${p} = ${sA}`,
    theory: `ترفع Alice القيمة العامة التي وصلتها من Bob (B = ${B}) إلى أسّها السري (a = ${a}) مع mod p. رياضياتياً: B^a = (g^b)^a = g^(ab) mod p = ${sA}.`,
    detail: (f) => { const t = tSA.trace[f]; return `bit ${t.bit}: square → ${t.sq}${t.mul ? `, then × ${B} → ${t.mul}` : ''}   (prefix k = ${t.k})`; },
    frames: tSA.trace.length, frameMs: 1400, sound: 'tick',
    view: {
      kind: 'pow', actor: 'Alice', label: 'Alice Shared Secret',
      base: B.toString(), exp: a.toString(), expName: 'a', mod: p.toString(),
      result: sA.toString(), resultName: 'Sₐ', ebits: a.toString(2), trace: tSA.trace, tone: 'a3',
    },
    preview: pvNum('Alice secret Sₐ (hex)', toHexW(sA)),
  });

  push({
    phase: 5, title: 'Bob computes shared secret S', sub: `S = A^b mod p = ${A}^${b} mod ${p} = ${sB}`,
    theory: `يرفع Bob القيمة العامة التي وصلته من Alice (A = ${A}) إلى أسّه السري (b = ${b}) مع mod p. رياضياتياً: A^b = (g^a)^b = g^(ab) mod p = ${sB}.`,
    detail: (f) => { const t = tSB.trace[f]; return `bit ${t.bit}: square → ${t.sq}${t.mul ? `, then × ${A} → ${t.mul}` : ''}   (prefix k = ${t.k})`; },
    frames: tSB.trace.length, frameMs: 1400, sound: 'tick',
    view: {
      kind: 'pow', actor: 'Bob', label: 'Bob Shared Secret',
      base: A.toString(), exp: b.toString(), expName: 'b', mod: p.toString(),
      result: sB.toString(), resultName: 'Sᵦ', ebits: b.toString(2), trace: tSB.trace, tone: 'a3',
    },
    preview: pvNum('Bob secret Sᵦ (hex)', toHexW(sB)),
  });

  push({
    phase: 5, title: 'Verify shared secret match', sub: `Sₐ = ${sA}  ${ok ? '===' : '≠'}  Sᵦ = ${sB}`,
    theory: `وصل الطرفان لنفس الرقم السري تماماً دون أن ينتقل عبر الشبكة: S = B^a mod p = A^b mod p = g^(ab) mod p = ${sA}. يمكن الآن استخدام هذا السر (بعد تمريره على KDF مثل HKDF أو SHA) كمفتاح لجلسة تشفير متماثل مثل AES أو ChaCha20.`,
    frames: 1, frameMs: 2600, sound: 'none',
    view: {
      kind: 'verify',
      p: p.toString(), g: g.toString(),
      a: a.toString(), b: b.toString(),
      A: A.toString(), B: B.toString(),
      sA: sA.toString(), sB: sB.toString(), ok,
    },
    preview: pvNum('Verified secret S (hex)', toHexW(sA)),
  });

  const hex = toHexW(sA);
  push({
    phase: 6, title: 'Final Shared Secret', sub: 'Diffie-Hellman complete',
    theory: `اكتملت عملية تبادل المفاتيح! المفتاح السري المشترك هو S = ${sA} (بالنظام الست عشري: 0x${hex}). أي شخص كان يراقب القناة رأى فقط (p, g, A, B) ولم يعرف أبداً a أو b أو S. تنبيه: Diffie-Hellman الأساسي وحده لا يوثّق الهوية (عرضة لهجوم Man-in-the-Middle) ولذلك يُدمج مع تواقيع رقمية أو شهادات في TLS.`,
    frames: 1, frameMs: 3000, sound: 'none',
    view: {
      kind: 'final', label: 'Shared Secret S (hex)', hex, bin: bitsOf(hex),
      lines: [
        { label: 'Shared secret S (decimal)', value: sA.toString() },
        { label: 'Public parameters (p, g)', value: `p = ${p} , g = ${g}` },
        { label: 'Public keys exchanged', value: `A = ${A} , B = ${B}` },
        { label: 'Private keys (kept secret)', value: `a = ${a} , b = ${b}` },
      ],
    },
    preview: {
      ...pvNum('Shared Secret S (DH)', hex),
      origin: (bit) => `bit ${bit + 1} of S = ${sA} (g^(a·b) mod ${p})`,
    },
  });

  return {
    algo: 'dh',
    phases: DH_PHASES,
    steps,
    notes,
    result: { label: 'Shared Secret', hex, bin: bitsOf(hex) || bitsToStr([]) },
  };
}
