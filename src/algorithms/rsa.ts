// RSA — pure algorithm logic using BigInt (textbook RSA, one byte per block, educational only).
import type { AlgoRun, AlgoStep, CipherMode, FinalView, FlowNode, OverviewView, Phase } from './types';
import { bytesToHex, bitsToStr, hex2 } from './bits';

export const RSA_PHASES: Phase[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'keygen', label: 'Key Generation' },
  { id: 'enc', label: 'Encryption  M^e mod n' },
  { id: 'dec', label: 'Decryption Check' },
  { id: 'final', label: 'Final Ciphertext' },
];

export interface RsaPrimesView { kind: 'primes'; p: string; q: string; fromSeed: boolean; seedNote: string; pCheck: string; qCheck: string }
export interface RsaMergeView { kind: 'merge'; p: string; q: string; n: string; pm1: string; qm1: string; phi: string }
export interface RsaEView { kind: 'e'; phi: string; tries: { e: string; g: string; ok: boolean; why: string }[]; e: string }
export interface RsaDView { kind: 'd'; e: string; phi: string; rows: { q: string; r: string; t: string }[]; d: string; check: string }
export interface RsaKeysView { kind: 'keys'; e: string; d: string; n: string }
export interface RsaTraceRow { bit: string; sq: string; mul?: string; k: string; res: string }
export interface RsaEncView {
  kind: 'enc'; idx: number; total: number; ch: string; m: string; e: string; n: string; c: string;
  ebits: string; trace: RsaTraceRow[]; mode: 'enc' | 'dec';
}
export interface RsaDecView { kind: 'dec'; n: string; d: string; rows: { c: string; m: string; ch: string; ok: boolean }[] }
export type RsaView = OverviewView | FinalView | RsaPrimesView | RsaMergeView | RsaEView | RsaDView | RsaKeysView | RsaEncView | RsaDecView;

/* ---------------- math helpers ---------------- */
export const modpow = (b: bigint, e: bigint, m: bigint): bigint => {
  let r = 1n; b %= m;
  while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; }
  return r;
};
const gcd = (a: bigint, b: bigint): bigint => { while (b) [a, b] = [b, a % b]; return a; };

export function isPrime(n: bigint): boolean {
  if (n < 2n) return false;
  const small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  for (const p of small) { if (n === p) return true; if (n % p === 0n) return false; }
  let d = n - 1n; let s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  for (const a of small) {
    let x = modpow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let comp = true;
    for (let r = 1; r < s; r++) { x = (x * x) % n; if (x === n - 1n) { comp = false; break; } }
    if (comp) return false;
  }
  return true;
}

const SEED_PRIMES: bigint[] = (() => { const o: bigint[] = []; for (let i = 101; i < 1000; i++) if (isPrime(BigInt(i))) o.push(BigInt(i)); return o; })();

const fnv = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };

export function deriveRsaPrimes(keyText: string): { p: bigint; q: bigint; fromSeed: boolean; note: string } {
  const nums = keyText.split(/[^0-9]+/).filter(Boolean);
  if (nums.length >= 2 && nums[0].length <= 18 && nums[1].length <= 18) {
    const p = BigInt(nums[0]); const q = BigInt(nums[1]);
    if (p !== q && isPrime(p) && isPrime(q) && p * q > 255n) return { p, q, fromSeed: false, note: 'p و q مأخوذان من حقل المفتاح.' };
  }
  const h = fnv(keyText);
  const p = SEED_PRIMES[h % SEED_PRIMES.length];
  let q = SEED_PRIMES[(Math.imul(h, 2654435761) >>> 7) % SEED_PRIMES.length];
  if (q === p) q = SEED_PRIMES[(SEED_PRIMES.indexOf(p) + 17) % SEED_PRIMES.length];
  return {
    p, q, fromSeed: true,
    note: nums.length >= 2 ? 'القيمتان المدخلتان ليستا عددين أوليين مناسبين (p·q > 255): تم اشتقاق p,q من الـ Seed.' : 'الصيغة المتوقعة «p,q» (عددان أوليان). تم اشتقاق p,q من الـ Seed تلقائياً.',
  };
}

const bitLen = (n: bigint) => n.toString(2).length;

function trial(n: bigint): string {
  if (n < 4n) return `${n} أولي`;
  const lim = n < 10n ** 12n ? BigInt(Math.floor(Math.sqrt(Number(n)))) : 0n;
  return lim ? `لا يقبل القسمة على أي عدد من 2 إلى ⌊√${n}⌋ = ${lim} ⇒ أولي` : `اختبار Miller–Rabin ⇒ أولي`;
}

export interface RsaKeys { p: bigint; q: bigint; n: bigint; phi: bigint; e: bigint; d: bigint }

export function makeRsaKeys(p: bigint, q: bigint) {
  const n = p * q; const phi = (p - 1n) * (q - 1n);
  const cands = [65537n, 257n, 17n, 5n, 3n];
  const tries: RsaEView['tries'] = [];
  let e = 0n;
  for (const c of cands) {
    const g = c < phi ? gcd(c, phi) : 0n;
    const ok = c < phi && g === 1n;
    tries.push({ e: c.toString(), g: c < phi ? g.toString() : '—', ok, why: c >= phi ? `e ≥ φ(n)` : g === 1n ? 'gcd = 1 ✓' : `gcd = ${g} ≠ 1 ✗` });
    if (ok) { e = c; break; }
  }
  if (!e) { e = 7n; while (gcd(e, phi) !== 1n) e += 2n; tries.push({ e: e.toString(), g: '1', ok: true, why: 'gcd = 1 ✓' }); }
  // extended Euclid
  let r0 = phi; let r1 = e; let t0 = 0n; let t1 = 1n;
  const rows: RsaDView['rows'] = [{ q: '—', r: r0.toString(), t: '0' }, { q: '—', r: r1.toString(), t: '1' }];
  while (r1 !== 0n) {
    const qq = r0 / r1;
    [r0, r1] = [r1, r0 - qq * r1];
    [t0, t1] = [t1, t0 - qq * t1];
    rows.push({ q: qq.toString(), r: r1.toString(), t: t1.toString() });
  }
  const d = ((t0 % phi) + phi) % phi;
  return { keys: { p, q, n, phi, e, d } as RsaKeys, tries, rows, ex: { r0, t0 } };
}

function modTrace(m: bigint, e: bigint, n: bigint, bitsStr?: string): { trace: RsaTraceRow[]; res: bigint } {
  const ebits = bitsStr ?? e.toString(2);
  let r = 1n; let k = 0n;
  const trace: RsaTraceRow[] = [];
  for (const bit of ebits) {
    const sq = (r * r) % n;
    k = k * 2n;
    let res = sq; let mul: string | undefined;
    if (bit === '1') { res = (sq * m) % n; mul = res.toString(); k += 1n; }
    trace.push({ bit, sq: sq.toString(), mul, k: k.toString(), res: res.toString() });
    r = res;
  }
  return { trace, res: r };
}

/** Fast path (no steps) for benchmarks: encrypts every byte. */
export function rsaQuick(plain: number[], keyText: string): number[] {
  const { p, q } = deriveRsaPrimes(keyText);
  const { keys } = makeRsaKeys(p, q);
  const w = Math.ceil(bitLen(keys.n) / 8);
  const out: number[] = [];
  for (const b of plain) {
    const c = modpow(BigInt(b), keys.e, keys.n);
    const hex = c.toString(16).padStart(w * 2, '0');
    for (let i = 0; i < hex.length; i += 2) out.push(parseInt(hex.slice(i, i + 2), 16));
  }
  return out;
}

export function runRSA(plainIn: number[], keyText: string, mode: CipherMode = 'encrypt'): AlgoRun<RsaView> {
  const isDec = mode === 'decrypt';
  const notes: string[] = [];
  const pr = deriveRsaPrimes(keyText);
  if (pr.fromSeed) notes.push(pr.note);
  const { keys, tries, rows } = makeRsaKeys(pr.p, pr.q);
  const { p, q, n, phi, e, d } = keys;
  const w = Math.ceil(bitLen(n) / 8) * 2; // hex digits per ciphertext block
  const blkBytes = w / 2;

  let plain = plainIn;
  let cipherBlocks: bigint[] = [];
  if (isDec) {
    const padded = plainIn.length % blkBytes === 0 ? plainIn : [...plainIn, ...Array(blkBytes - (plainIn.length % blkBytes)).fill(0)];
    if (padded.length !== plainIn.length) notes.push(`Input padded to a multiple of ${blkBytes} bytes per RSA block.`);
    for (let i = 0; i < padded.length; i += blkBytes) {
      let val = 0n;
      for (let j = 0; j < blkBytes; j++) val = (val << 8n) | BigInt(padded[i + j]);
      cipherBlocks.push(val);
    }
    if (cipherBlocks.length > 8) {
      cipherBlocks = cipherBlocks.slice(0, 8);
      notes.push('Only the first 8 ciphertext blocks were processed.');
    }
    if (!cipherBlocks.length) {
      cipherBlocks = [0n];
      notes.push('Input is empty: one zero block was used.');
    }
  } else {
    if (plain.length > 8) { plain = plain.slice(0, 8); notes.push('تم استخدام أول 8 بايت فقط (كل بايت = خطوة تشفير مستقلة).'); }
    if (!plain.length) { plain = [0]; notes.push('النص فارغ: تم استخدام بايت صفري واحد.'); }
  }

  const steps: AlgoStep<RsaView>[] = [];
  const push = (s: AlgoStep<RsaView>) => steps.push(s);
  const toHexW = (c: bigint) => c.toString(16).padStart(w, '0');
  const bitsOf = (hex: string) => hex.split('').map((h) => parseInt(h, 16).toString(2).padStart(4, '0')).join('');
  const pvNum = (label: string, hex: string, progress?: number) => ({ label, hex, bin: bitsOf(hex), progress });

  const nodes: FlowNode[] = [
    { id: 'pq', label: 'p , q', sub: 'two primes', x: 80, y: 60, tone: 'a2' },
    { id: 'n', label: 'n = p·q', sub: 'φ(n) = (p−1)(q−1)', x: 270, y: 60, w: 140, tone: 'a2' },
    { id: 'ed', label: 'e , d', sub: 'e·d ≡ 1 (mod φ)', x: 470, y: 60, w: 140, tone: 'a4' },
    { id: 'pub', label: 'Public (e, n)', sub: 'encrypt', x: 680, y: 60, w: 130, tone: 'a1' },
    { id: 'm', label: 'Plaintext M', sub: `${plain.length} byte(s)`, x: 80, y: 200, tone: 'a1' },
    { id: 'enc', label: 'C = M^e mod n', sub: 'square & multiply', x: 400, y: 200, w: 160, tone: 'a5' },
    { id: 'c', label: 'Ciphertext C', sub: 'numbers', x: 640, y: 200, tone: 'a3' },
    { id: 'dec', label: 'M = C^d mod n', sub: 'verify', x: 810, y: 130, w: 130, tone: 'a4' },
  ];
  const edges: [string, string][] = [['pq', 'n'], ['n', 'ed'], ['ed', 'pub'], ['m', 'enc'], ['pub', 'enc'], ['enc', 'c'], ['c', 'dec']];
  push({
    phase: 0, title: `Overview — RSA${isDec ? ' (Decrypt)' : ''}`,
    theory: 'RSA خوارزمية تشفير غير متماثل (Asymmetric): مفتاح عام (e, n) للتشفير ومفتاح خاص (d, n) لفك التشفير. أمانها مبني على صعوبة تحليل n = p·q إلى عوامله الأولية. نمرّ بتوليد المفاتيح، ثم نشفّر كل بايت من الرسالة على حدة (Textbook RSA) ثم نتحقق بفك التشفير. تنبيه: بدون حشو مثل OAEP وبأعداد صغيرة لا يصلح هذا للاستخدام الفعلي.',
    frames: 1, frameMs: 4000,
    view: {
      kind: 'overview', nodes, edges, height: 270,
      info: [{ label: isDec ? `Ciphertext blocks (${blkBytes} B each)` : 'Plaintext bytes', value: bytesToHex(plainIn, ' ') || '(empty)' }, { label: 'Key field', value: keyText || '(empty)' }],
    },
    preview: pvNum(isDec ? 'Ciphertext (hex)' : 'Plaintext (hex)', bytesToHex(plainIn)),
  });

  push({
    phase: 1, title: 'Choose primes p and q', sub: 'Key Generation 1/5',
    theory: `نختار عددين أوليين مختلفين: p = ${p} و q = ${q}. تم التحقق من أوليّتهما. في التطبيقات الحقيقية يكون كل منهما بطول 1024 بت أو أكثر؛ نستخدم هنا أعداداً صغيرة لتتضح الفكرة. ${pr.fromSeed ? pr.note : ''}`,
    frames: 1, frameMs: 2600, sound: 'none',
    view: { kind: 'primes', p: p.toString(), q: q.toString(), fromSeed: pr.fromSeed, seedNote: pr.note, pCheck: trial(p), qCheck: trial(q) },
    preview: pvNum('p ‖ q (hex)', p.toString(16) + q.toString(16)),
  });
  push({
    phase: 1, title: 'Compute n and φ(n)', sub: 'Key Generation 2/5',
    theory: `الضرب: n = p × q = ${p} × ${q} = ${n} (وهو «المقياس» Modulus الذي يظهر في المفتاحين العام والخاص). ثم دالة أويلر: φ(n) = (p−1)(q−1) = ${p - 1n} × ${q - 1n} = ${phi}. φ(n) تبقى سراً لأن معرفتها تكافئ تحليل n.`,
    detail: (f) => (f === 0 ? `n = ${p} × ${q} = ${n}` : `φ(n) = ${p - 1n} × ${q - 1n} = ${phi}`),
    frames: 2, frameMs: 2200, sound: 'tick',
    view: { kind: 'merge', p: p.toString(), q: q.toString(), n: n.toString(), pm1: (p - 1n).toString(), qm1: (q - 1n).toString(), phi: phi.toString() },
    preview: pvNum('n (hex)', n.toString(16)),
  });
  push({
    phase: 1, title: 'Choose public exponent e', sub: 'Key Generation 3/5',
    theory: `نختار e بحيث 1 < e < φ(n) و gcd(e, φ(n)) = 1 (أي أولي نسبياً مع φ(n)). نجرّب القيم الشائعة بالترتيب (65537, 257, 17, 5, 3) ونأخذ أول قيمة تحقق الشرط: e = ${e}.`,
    detail: (f) => `e = ${tries[f].e} ⇒ ${tries[f].why}`,
    frames: tries.length, frameMs: 1400, sound: 'tick',
    view: { kind: 'e', phi: phi.toString(), tries, e: e.toString() },
    preview: pvNum('e (hex)', e.toString(16)),
  });
  push({
    phase: 1, title: 'Compute private exponent d', sub: 'Key Generation 4/5',
    theory: `نحسب d = e⁻¹ mod φ(n) أي e·d ≡ 1 (mod φ(n)) باستخدام خوارزمية إقليدس الموسعة (Extended Euclid). نكرّر القسمة ونحدّث معامل t حتى يصبح الباقي 0؛ آخر t صالح (mod φ) هو d = ${d}. تحقق: ${e} × ${d} mod ${phi} = ${(e * d) % phi}.`,
    detail: (f) => (f < rows.length ? `السطر ${f + 1}: r = ${rows[f].r}, t = ${rows[f].t}` : `d = ${d}`),
    frames: rows.length + 1, frameMs: 900, sound: 'tick',
    view: { kind: 'd', e: e.toString(), phi: phi.toString(), rows, d: d.toString(), check: `${e} × ${d} mod ${phi} = ${(e * d) % phi}` },
    preview: pvNum('d (hex)', d.toString(16)),
  });
  push({
    phase: 1, title: 'Public & Private keys', sub: 'Key Generation 5/5',
    theory: `المفتاح العام (e, n) = (${e}, ${n}) يمكن نشره للجميع. المفتاح الخاص (d, n) = (${d}, ${n}) يُحفظ سراً. من يعرف (e, n) فقط لا يستطيع حساب d دون تحليل n.`,
    frames: 1, frameMs: 2600, sound: 'none',
    view: { kind: 'keys', e: e.toString(), d: d.toString(), n: n.toString() },
    preview: pvNum('n (hex)', n.toString(16)),
  });

  if (isDec) {
    const ms: bigint[] = [];
    cipherBlocks.forEach((C, idx) => {
      const { trace, res } = modTrace(C, d, n);
      ms.push(res);
      const byteVal = Number(res & 0xffn);
      const ch = byteVal >= 32 && byteVal < 127 ? String.fromCharCode(byteVal) : `0x${hex2(byteVal)}`;
      const soFar = ms.map((x) => hex2(Number(x & 0xffn))).join('');
      push({
        phase: 2, title: `Decrypt block ${idx + 1}/${cipherBlocks.length}  (C = ${C})`, sub: `C = ${C} → M = ${res} ('${ch}')`,
        theory: `فك تشفير الكتلة ${idx + 1} (C = ${C}) بالمفتاح الخاص d = ${d}: M = C^d mod n = ${C}^${d} mod ${n} باستخدام التربيع والضرب (Square-and-Multiply) على بتات d = ${d.toString(2)}₂. النتيجة: M = ${res} ('${ch}').`,
        detail: (f) => { const t = trace[f]; return `bit ${t.bit}: square → ${t.sq}${t.mul ? `, then × C → ${t.mul}` : ''}   (prefix exponent k = ${t.k})`; },
        frames: trace.length, frameMs: 1200, sound: 'tick',
        view: { kind: 'enc', idx, total: cipherBlocks.length, ch, m: C.toString(), e: d.toString(), n: n.toString(), c: res.toString(), ebits: d.toString(2), trace, mode: 'dec' },
        preview: pvNum(`Plaintext so far (${ms.length}/${cipherBlocks.length})`, soFar),
      });
    });

    const vrows = ms.map((m, i) => {
      const cCheck = modpow(m, e, n);
      const bv = Number(m & 0xffn);
      return { c: cipherBlocks[i].toString(), m: m.toString(), ch: bv >= 32 && bv < 127 ? String.fromCharCode(bv) : `0x${hex2(bv)}`, ok: cCheck === cipherBlocks[i] };
    });
    push({
      phase: 3, title: 'Re-encrypt & verify', sub: 'C = M^e mod n',
      theory: `للتحقق نعيد تشفير القيم المسترجعة بالمفتاح العام (e = ${e}): C = M^e mod n.`,
      detail: (f) => `${vrows[f].m}^${e} mod ${n} = ${vrows[f].c} ('${vrows[f].ch}')`,
      frames: vrows.length, frameMs: 1200, sound: 'tick',
      view: { kind: 'dec', n: n.toString(), d: e.toString(), rows: vrows },
      preview: pvNum('Recovered bytes (hex)', ms.map((x) => hex2(Number(x & 0xffn))).join('')),
    });

    const pBytes = ms.map((x) => Number(x & 0xffn));
    const pHex = bytesToHex(pBytes);
    const pText = pBytes.filter((b) => b >= 32 && b < 127).map((b) => String.fromCharCode(b)).join('');
    push({
      phase: 4, title: 'Final Plaintext', sub: 'RSA decryption complete',
      theory: `اكتمل فك التشفير بالمفتاح الخاص (d, n) = (${d}, ${n}). النص الأصلي المسترجع معروض أدناه بالـ Hex والنص المقروء.`,
      frames: 1, frameMs: 3000, sound: 'none',
      view: {
        kind: 'final', label: 'RSA Recovered Plaintext', hex: pHex, bin: bitsOf(pHex), text: pText || undefined,
        lines: [{ label: 'Values (decimal)', value: ms.join(' , ') }, { label: 'Public key (e, n)', value: `(${e}, ${n})` }, { label: 'Private key (d, n)', value: `(${d}, ${n})` }],
      },
      preview: { ...pvNum('Plaintext (RSA)', pHex), origin: (b) => { const blk = Math.floor(b / 8); return `byte ${blk + 1}  ←  block ${cipherBlocks[blk] ?? 0}^d mod n`; } },
    });

    return { algo: 'rsa', phases: RSA_PHASES, steps, notes, result: { label: 'Plaintext', hex: pHex, bin: bitsOf(pHex) || bitsToStr([]), text: pText || undefined } };
  }

  /* encryption of each byte */
  const cs: bigint[] = [];
  plain.forEach((m, idx) => {
    const M = BigInt(m);
    const { trace, res } = modTrace(M, e, n);
    cs.push(res);
    const ch = m >= 32 && m < 127 ? String.fromCharCode(m) : `0x${hex2(m)}`;
    const soFar = cs.map(toHexW).join('');
    push({
      phase: 2, title: `Encrypt byte ${idx + 1}/${plain.length}  ('${ch}')`, sub: `M = ${m} → C = ${res}`,
      theory: `تشفير الحرف '${ch}' (M = ${m}): C = M^e mod n = ${m}^${e} mod ${n}. حساب M^e كاملاً ضخم جداً، لذلك نستخدم التربيع والضرب (Square-and-Multiply): نقرأ بتات e = ${e.toString(2)}₂ من اليسار؛ في كل بت نربّع الناتج دائماً، وإن كان البت 1 نضرب أيضاً في M، مع mod n في كل مرحلة. العدّاد يعرض أُسّ البادئة الحالية، والمؤشر على الحلقة يدور ويقف عند باقي القسمة. النتيجة: C = ${res}.`,
      detail: (f) => { const t = trace[f]; return `bit ${t.bit}: square → ${t.sq}${t.mul ? `, then × M → ${t.mul}` : ''}   (prefix exponent k = ${t.k})`; },
      frames: trace.length, frameMs: 1500, sound: 'tick',
      view: { kind: 'enc', idx, total: plain.length, ch, m: String(m), e: e.toString(), n: n.toString(), c: res.toString(), ebits: e.toString(2), trace, mode: 'enc' },
      preview: pvNum(`Ciphertext so far (${cs.length}/${plain.length})`, soFar),
    });
  });

  /* decryption check */
  const drows = cs.map((c, i) => {
    const m = modpow(c, d, n);
    return { c: c.toString(), m: m.toString(), ch: plain[i] >= 32 && plain[i] < 127 ? String.fromCharCode(Number(m)) : `0x${hex2(Number(m))}`, ok: Number(m) === plain[i] };
  });
  push({
    phase: 3, title: 'Decrypt & verify', sub: 'M = C^d mod n',
    theory: `للتحقق نفك التشفير بالمفتاح الخاص: M = C^d mod n = C^${d} mod ${n}. نحصل على الأحرف الأصلية نفسها (${drows.every((r) => r.ok) ? '✓ تطابق كامل' : '✗ عدم تطابق'}). كل ضغطة تفك كتلة واحدة وتظهر حلقة الباقي عند M.`,
    detail: (f) => `${drows[f].c}^${d} mod ${n} = ${drows[f].m} ('${drows[f].ch}')`,
    frames: drows.length, frameMs: 1300, sound: 'tick',
    view: { kind: 'dec', n: n.toString(), d: d.toString(), rows: drows },
    preview: pvNum('Ciphertext (hex)', cs.map(toHexW).join('')),
  });

  const hex = cs.map(toHexW).join('');
  push({
    phase: 4, title: 'Final Ciphertext', sub: 'RSA complete',
    theory: `النص المشفر هو قائمة أعداد، لكل بايت من النص عدد C < n. عرضناها هنا بالـ Hex بعرض ثابت (${w} خانة لكل كتلة). مرّر الماوس فوق أي بايت لمعرفة الحرف الذي جاء منه.`,
    frames: 1, frameMs: 3000, sound: 'none',
    view: {
      kind: 'final', label: 'RSA Ciphertext (blocks)', hex, bin: bitsOf(hex),
      lines: [{ label: 'Blocks (decimal)', value: cs.join(' , ') }, { label: 'Public key (e, n)', value: `(${e}, ${n})` }, { label: 'Private key (d, n)', value: `(${d}, ${n})` }],
    },
    preview: { ...pvNum('Ciphertext (RSA)', hex), origin: (b) => { const blk = Math.floor(b / (w * 4)); return `block ${blk + 1}  ←  char '${String.fromCharCode(plain[blk] ?? 0)}' (M^e mod n)`; } },
  });

  return { algo: 'rsa', phases: RSA_PHASES, steps, notes, result: { label: 'Ciphertext', hex, bin: bitsOf(hex) || bitsToStr([]) } };
}
