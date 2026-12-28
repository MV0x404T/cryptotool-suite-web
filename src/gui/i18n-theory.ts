// English translations of the (Arabic) theory explanations, keyed by step title patterns.
// Returns null when no translation exists — the GUI then falls back to the Arabic text.
import type { AlgoId, AlgoStep } from '../algorithms';
import { hex8 } from '../algorithms/bits';

const num = (title: string, re: RegExp): number | null => {
  const m = title.match(re);
  return m ? Number(m[1]) : null;
};

export function theoryEn(algoId: AlgoId, step: AlgoStep): string | null {
  const title = step.title;
  const v = step.view as Record<string, any>;
  switch (algoId) {
    case 'des': return desTheory(title, v);
    case 'aes': return aesTheory(title, v);
    case 'sha1': return shaTheory(title, v);
    case 'rsa': return rsaTheory(title, v);
    case 'dh': return dhTheory(title, v);
    case 'rc4': return rc4Theory(title, v);
    case 'chacha20': return chaTheory(title, v);
  }
}

/* --------------------------------------------------------------------- DES */
function desTheory(title: string, v: Record<string, any>): string | null {
  if (title.startsWith('Overview'))
    return 'DES (Data Encryption Standard) is a symmetric block cipher: it processes a 64-bit block with a 64-bit key (56 effective bits + 8 parity bits). Two paths: (1) the key schedule — PC-1, then 16 circular left shifts, then PC-2 — producing 16 subkeys K1…K16 of 48 bits each; (2) the data path — an initial permutation (IP), 16 Feistel rounds, a final swap, and IP⁻¹. Press Start or Next Step to begin.';
  if (title.startsWith('PC-1'))
    return 'Permuted Choice 1: the key is reduced from 64 to 56 bits by dropping the parity bits (bits 8, 16, 24, … 64 — shown dimmed), then the remaining 56 bits are reordered by the PC-1 table. On each Next Step press, the source bit lights up in the key and flies along a curved path to its new position.';
  if (title.startsWith('Split → C0'))
    return 'Split the 56-bit output into two equal halves: C0 (first 28 bits) and D0 (last 28 bits). In every round both halves are rotated left together (circular left shift) by 1 or 2 bits according to the shift schedule.';
  const sh = num(title, /Left Shift for K(\d+)/);
  if (sh !== null)
    return `Round ${sh}: rotate C${sh - 1} and D${sh - 1} left by ${v.shift} bit${v.shift > 1 ? 's' : ''}. Bits leaving the left end do not disappear — they rise along an arc and return at the far right (circular), giving C${sh} and D${sh}. Shift schedule: 1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1.`;
  const pc2 = num(title, /PC-2 → K(\d+)/);
  if (pc2 !== null)
    return pc2 === 1
      ? 'Permuted Choice 2: from the 56 bits (CnDn) we select 48 bits and reorder them by the PC-2 table to get the subkey Kn (48 bits). 8 bits are discarded (shown dimmed). Each subkey takes slightly different bits because CnDn changes every round.'
      : `Apply PC-2 to C${pc2}D${pc2} to get subkey K${pc2} (48 bits). (All arcs appear at once with a staggered delay.)`;
  if (title.startsWith('Initial Permutation'))
    return 'Initial Permutation (IP): reorders the plaintext bits (64) by the IP table. It has no security value of its own (it was designed for old hardware) but it is part of the standard. The output is then split into two halves.';
  if (title.startsWith('Split → L0'))
    return 'Split the IP output into two halves: L0 (first 32 bits) and R0 (last 32 bits). The Feistel structure works on these two halves for 16 rounds: Ln = Rn−1 and Rn = Ln−1 ⊕ f(Rn−1, Kn).';
  const ex = num(title, /Round (\d+) — Expansion E/);
  if (ex !== null)
    return `Expansion E: take R${ex - 1} (32 bits) and split it into 8 groups of 4 bits. Each group is extended by one bit on each side: the last bit of the previous group at the front, and the first bit of the next group at the back (circularly). Each group becomes 6 bits, giving 48 bits — matching the subkey K${ex}.`;
  const kl = num(title, /Round \d+ — XOR with K(\d+)/);
  const xr = num(title, /Round (\d+) — XOR with K/);
  if (xr !== null)
    return `Combine E(R${xr - 1}) with subkey K${kl ?? xr} using bitwise XOR: the result is 0 if the bits match and 1 if they differ. This is the only place the key enters the round. The output (48 bits) is split into 8 groups B1…B8 of 6 bits.`;
  const sb = num(title, /Round (\d+) — S-Boxes/);
  if (sb !== null)
    return `The S-boxes: each group Bi of 6 bits enters box Si. The first and last bits (row colour) select the row 0–3, and the four middle bits (column colour) select the column 0–15. The cell at the intersection holds a number 0–15 that becomes 4 bits. This non-linear step is the secret of DES's strength (confusion). Each press processes one box.`;
  const pp = num(title, /Round (\d+) — Permutation P/);
  if (pp !== null)
    return `Permutation P: reorder the 32 bits coming out of the S-boxes by the P table, so that bits from each box spread across several boxes in the next round (diffusion). The output is f(R${pp - 1}, K${pp}).`;
  const lf = num(title, /Round (\d+) — L ⊕ f/);
  if (lf !== null)
    return `Combine the left half L${lf - 1} with f(R${lf - 1}, K${lf}) using XOR to get the new R${lf}, while L${lf} equals R${lf - 1} directly. Round ${lf} is complete${lf < 16 ? ` and round ${lf + 1} starts with the new halves.` : ' — the last round.'}`;
  if (title.startsWith('Final Swap'))
    return 'Final swap (32-bit swap): after round 16 the two halves are swapped so the order becomes R16 then L16 instead of L16 then R16. This is what makes decryption possible with the exact same algorithm, just using the keys in reverse order (K16 … K1).';
  if (title.startsWith('Final Plaintext'))
    return 'Decryption complete: the original plaintext has been recovered using the exact same Feistel structure with reversed subkeys (K16 … K1).';
  if (title.startsWith('Inverse IP'))
    return 'The final permutation IP⁻¹ is the exact inverse of IP: it reorders R16L16 to produce the ciphertext (64 bits). Hover any bit in the output (here or in the Final Output box) to see its source bit and link.';
  if (title.startsWith('Final Ciphertext'))
    return 'Encryption complete: the ciphertext (64 bits) is ready. With the same key, decryption is possible by running the same algorithm with the keys in reverse order (K16 … K1).';
  return null;
}

/* -------------------------------------------------------------------- SHA-1 */
function shaTheory(title: string, v: Record<string, any>): string | null {
  if (title.startsWith('Overview'))
    return 'SHA-1 is a hash function that turns a message of any length into a fixed 160-bit (20-byte) fingerprint. Stages: (1) padding to 512 bits, (2) splitting into 16 words then expanding to 80 words W0…W79, (3) 80 rounds updating five registers A,B,C,D,E (32 bits each) starting from the constants H0…H4, (4) adding the result to H to produce the digest. SHA-1 needs no key and is no longer considered secure against collisions.';
  if (title.startsWith('Padding'))
    return 'Padding: (1) append a "1" bit right after the message (byte 0x80), (2) add zeros until the length is 448 bits (mod 512), (3) append the original message length in bits as a 64-bit big-endian number. The block is now exactly 512 bits. Each press reveals one more segment with a typewriter effect.';
  if (title.startsWith('Parse → W0'))
    return 'Split the block (64 bytes) into 16 words W0…W15, each 32 bits (4 bytes) in big-endian order: the first byte is the most significant.';
  if (title.startsWith('Message Schedule'))
    return 'Word expansion: for t from 16 to 79: Wt = ROTL¹( W(t−3) ⊕ W(t−8) ⊕ W(t−14) ⊕ W(t−16) ). The four source words light up, then the new word, and the rotate-left arc is shown: the first bit rises and returns at the far right.';
  const rd = num(title, /Round (\d+) —/);
  if (rd !== null)
    return `Round ${v.t}: (1) compute f(B,C,D) = ${v.fname}. (2) TEMP = ROTL⁵(A) + f + E + K + W${v.t} (mod 2³²) with K = ${hex8(v.k)}. (3) update the registers: A ← TEMP, B ← A, C ← ROTL³⁰(B), D ← C, E ← D. Each press performs one of these three stages.`;
  if (title.startsWith('Add to initial state'))
    return 'After round 79, add each register to its initial value (mod 2³²): H0 = H0 + A, H1 = H1 + B, … then concatenate H0‖H1‖H2‖H3‖H4 to form the digest (160 bits). Each press updates one word with a counter effect.';
  if (title.startsWith('Final Digest'))
    return 'Complete: this is the SHA-1 digest (160 bits). Changing a single bit of the message changes roughly half the digest bits (avalanche effect). Hover any byte of the output to see which register it came from.';
  return null;
}

/* --------------------------------------------------------------------- RSA */
function rsaTheory(title: string, v: Record<string, any>): string | null {
  if (title.startsWith('Overview'))
    return 'RSA is an asymmetric (public-key) cipher: a public key (e, n) encrypts and a private key (d, n) decrypts. Its security rests on the difficulty of factoring n = p·q. We go through key generation, then encrypt each byte of the message separately (textbook RSA), then verify by decrypting. Warning: without padding such as OAEP and with small numbers this is not suitable for real use.';
  if (title.startsWith('Choose primes'))
    return `Choose two distinct primes: p = ${v.p} and q = ${v.q}. Their primality has been verified. In real applications each would be 1024 bits or more; here we use small numbers to make the idea clear.`;
  if (title.startsWith('Compute n and φ'))
    return `Multiplication: n = p × q = ${v.p} × ${v.q} = ${v.n} (the modulus that appears in both keys). Then Euler's totient: φ(n) = (p−1)(q−1) = ${v.pm1} × ${v.qm1} = ${v.phi}. φ(n) stays secret because knowing it is equivalent to factoring n.`;
  if (title.startsWith('Choose public exponent'))
    return `Choose e with 1 < e < φ(n) and gcd(e, φ(n)) = 1 (coprime with φ(n)). We try the common values in order (65537, 257, 17, 5, 3) and take the first that satisfies the condition: e = ${v.e}.`;
  if (title.startsWith('Compute private exponent'))
    return `Compute d = e⁻¹ mod φ(n), i.e. e·d ≡ 1 (mod φ(n)), using the extended Euclidean algorithm. We repeat the division and update the coefficient t until the remainder is 0; the last valid t (mod φ) is d = ${v.d}. Check: ${v.e} × ${v.d} mod ${v.phi} = ${v.check}.`;
  if (title.startsWith('Public & Private keys'))
    return `The public key (e, n) = (${v.e}, ${v.n}) can be published to everyone. The private key (d, n) = (${v.d}, ${v.n}) is kept secret. Anyone who knows only (e, n) cannot compute d without factoring n.`;
  if (title.startsWith('Encrypt byte'))
    return `Encrypt the character '${v.ch}' (M = ${v.m}): C = M^e mod n = ${v.m}^${v.e} mod ${v.n}. Computing M^e in full is huge, so we use square-and-multiply: read the bits of e = ${v.ebits}₂ from the left; at each bit always square the result, and if the bit is 1 also multiply by M, taking mod n at every stage. The counter shows the current prefix exponent, and the ring pointer rotates and stops at the remainder. Result: C = ${v.c}.`;
  if (title.startsWith('Decrypt & verify')) {
    const ok = (v.rows as { ok: boolean }[]).every((r) => r.ok);
    return `To verify, decrypt with the private key: M = C^d mod n = C^${v.d} mod ${v.n}. We get the same original characters (${ok ? 'full match' : 'mismatch'}). Each press decrypts one block and shows the remainder ring at M.`;
  }
  if (title.startsWith('Decrypt block'))
    return `Decrypt ciphertext block ${v.idx + 1} (C = ${v.m}) using the private key d = ${v.e}: M = C^d mod n = ${v.m}^${v.e} mod ${v.n} via square-and-multiply over the bits of d = ${v.ebits}₂. Result: M = ${v.c} ('${v.ch}').`;
  if (title.startsWith('Re-encrypt & verify'))
    return `To verify, re-encrypt the recovered bytes with the public exponent e = ${v.d}: C = M^e mod n.`;
  if (title.startsWith('Final Plaintext'))
    return 'Decryption complete: the original plaintext has been recovered with the private key (d, n). Shown below in hex and readable ASCII.';
  if (title.startsWith('Final Ciphertext')) {
    const blocks = String(v.lines?.[0]?.value ?? '').split(' , ').filter(Boolean).length;
    const w = blocks ? Math.round(v.hex.length / blocks) : v.hex.length;
    return `The ciphertext is a list of numbers, one C < n per plaintext byte. Shown here in hex with a fixed width (${w} digits per block). Hover any byte to see which character it came from.`;
  }
  return null;
}

/* --------------------------------------------------------------------- RC4 */
function rc4Theory(title: string, v: Record<string, any>): string | null {
  void v;
  if (title.startsWith('Overview'))
    return 'RC4 is a stream cipher: it generates a pseudo-random byte stream (keystream) from the key, then combines each byte with the corresponding plaintext byte using XOR. Two stages: KSA scrambles the S array (256 bytes) with the key, and PRGA emits one keystream byte per plaintext byte. Note: RC4 is no longer secure (bias in the early keystream) and is used here for learning only.';
  if (title.startsWith('KSA — Initialize'))
    return 'KSA initialisation: fill S with the values 0…255 in order (identity permutation), and repeat the key bytes K cyclically to cover 256 positions: K[i mod len]. The key used is shown in hex above.';
  if (title.startsWith('KSA — Scrambling'))
    return 'Scrambling: j = 0, then for each i from 0 to 255: j = (j + S[i] + K[i mod len]) mod 256, then swap S[i] with S[j]. Pointer i (cyan) walks in order, pointer j (purple) jumps according to the key; the two swapped cells slide into each other\'s place. Each press performs one iteration.';
  if (title.startsWith('PRGA —'))
    return 'PRGA: for each plaintext byte: i = (i+1) mod 256; j = (j + S[i]) mod 256; swap S[i] and S[j]; then the keystream byte K = S[(S[i] + S[j]) mod 256]. K leaves the array (highlighted cell) and flies to the XOR table to combine with the plaintext byte: C = P ⊕ K.';
  if (title.startsWith('Final Plaintext'))
    return 'Decryption complete: plaintext = ciphertext ⊕ keystream using the exact same key and generated keystream.';
  if (title.startsWith('Final Ciphertext'))
    return 'The ciphertext = plaintext ⊕ keystream. Decryption is the same operation: generate the same keystream from the same key and apply XOR again. Warning: never reuse the same key twice (key reuse).';
  return null;
}

/* ----------------------------------------------------------------- ChaCha20 */
function chaTheory(title: string, v: Record<string, any>): string | null {
  if (title.startsWith('Overview'))
    return 'ChaCha20 is a stream cipher designed by Daniel J. Bernstein, built on just three operations: Add, Rotate and XOR — i.e. ARX — so it is fast and resistant to timing attacks. A 4×4 state of 32-bit words is built (constants + 256-bit key + counter + nonce), then 20 rounds are applied (10 pairs: column then diagonal), and the result is added to the original state to give 64 bytes of keystream, combined with the text by XOR.';
  if (title.startsWith('Setup the 4×4'))
    return 'Build the 4×4 state matrix (16 words × 32 bits): the first row is the four constants for the text "expand 32-byte k", then 8 key words (little-endian), then the block counter (32 bits), then 3 nonce words. Each press fills one group in its own colour.';
  const qr = num(title, /Round (\d+) ·/);
  if (qr !== null)
    return `Quarter round on cells (${(v.idx as number[]).join(', ')}) — a ${v.rtype} round. Applied to variables a,b,c,d as four ARX lines: a+=b; d^=a; d<<<=16 then c+=d; b^=c; b<<<=12 then a+=b; d^=a; d<<<=8 then c+=d; b^=c; b<<<=7. The four affected cells light up and their hex values update immediately. Each press = one line (3 operations).`;
  if (title.startsWith('Add the original state'))
    return 'After the 20 rounds, add (mod 2³²) each word of the computed state to its counterpart from the original state before the rounds. This step makes the function irreversible (without it the rounds could be inverted to recover the key).';
  if (title.startsWith('Serialize'))
    return 'Convert the 16 words to 64 bytes in little-endian order (least significant byte first). This is the first keystream block. For longer text the counter is incremented by 1 and the process repeats.';
  if (title.startsWith('XOR Ciphertext'))
    return 'Combine each ciphertext byte with the corresponding keystream byte by XOR: P[i] = C[i] ⊕ KS[i]. ChaCha20 decryption uses the exact same keystream with the same key and nonce.';
  if (title.startsWith('Final Plaintext'))
    return 'Decryption complete: plaintext = ciphertext ⊕ keystream.';
  if (title.startsWith('XOR Plaintext'))
    return 'Combine each plaintext byte with the corresponding keystream byte by XOR: C[i] = P[i] ⊕ KS[i]. Decryption is the same operation with the same key and nonce. Warning: never reuse the same (key, nonce) pair.';
  if (title.startsWith('Final Ciphertext'))
    return 'Encryption complete: ciphertext = plaintext ⊕ keystream. Hover any byte of the output to identify the XOR column it came from.';
  return null;
}

/* ---------------------------------------------------------- Diffie-Hellman */
function dhTheory(title: string, v: Record<string, any>): string | null {
  if (title.startsWith('Overview'))
    return 'Diffie-Hellman key exchange lets two parties (Alice and Bob) agree on a shared secret S over an insecure, eavesdropped channel without ever transmitting the secret itself. Its security relies on the Discrete Logarithm Problem: computing A = g^a mod p is easy, while recovering a from (p, g, A) is computationally infeasible for large primes.';
  if (title.startsWith('Agree on public parameters'))
    return `Both parties publicly agree on a prime modulus p = ${v.p} and a base generator g = ${v.g}. These values are public and visible to any eavesdropper (Eve). ${v.isPrimitive ? `Here g is a primitive root mod p (order ${v.gOrder} = p − 1), so its powers generate every value from 1 to p − 1.` : `Its order is ${v.gOrder}; in real systems a primitive root or large safe-prime subgroup is chosen.`}`;
  if (title.startsWith('Choose secret private keys'))
    return `Alice chooses a private secret a = ${v.a} and Bob chooses a private secret b = ${v.b}, both in [2, p − 2]. Neither secret ever leaves its owner. Tip: enter two numbers like "6,15" in Plaintext to try your own private keys.`;
  if (title.startsWith('Alice computes public key A'))
    return `Alice computes her public key A = g^a mod p = ${v.base}^${v.exp} mod ${v.mod} using square-and-multiply over the bits of a = ${v.ebits}₂. Each step squares the running value mod p, and multiplies by g mod p whenever the bit is 1. The result A = ${v.result} is safe to share publicly.`;
  if (title.startsWith('Bob computes public key B'))
    return `In parallel, Bob computes his public key B = g^b mod p = ${v.base}^${v.exp} mod ${v.mod} using square-and-multiply over the bits of b = ${v.ebits}₂. The result B = ${v.result} is ready to send over the public channel.`;
  if (title.startsWith('Exchange public keys'))
    return `Alice sends A = ${v.A} to Bob and Bob sends B = ${v.B} to Alice across the public channel. Eve sees (p=${v.p}, g=${v.g}, A=${v.A}, B=${v.B}) but does not know a or b. Recovering them requires solving the discrete logarithm problem.`;
  if (title.startsWith('Alice computes shared secret'))
    return `Alice raises Bob's public value B = ${v.base} to her secret exponent a = ${v.exp} mod p = ${v.mod}. Mathematically: B^a = (g^b)^a = g^(ab) mod p = ${v.result}.`;
  if (title.startsWith('Bob computes shared secret'))
    return `Bob raises Alice's public value A = ${v.base} to his secret exponent b = ${v.exp} mod p = ${v.mod}. Mathematically: A^b = (g^a)^b = g^(ab) mod p = ${v.result}.`;
  if (title.startsWith('Verify shared secret match'))
    return `Both parties independently arrived at the exact same secret without sending it: S = B^a mod p = A^b mod p = g^(ab) mod p = ${v.sA}. In practice this secret is passed through a KDF (such as HKDF/SHA-256) to derive symmetric session keys for AES or ChaCha20.`;
  if (title.startsWith('Final Shared Secret'))
    return 'Key exchange complete! Both Alice and Bob hold the identical shared secret S, while Eve only saw (p, g, A, B). Note: textbook Diffie-Hellman does not authenticate identities (vulnerable to man-in-the-middle attacks), so TLS pairs it with digital signatures and certificates.';
  return null;
}

/* ----------------------------------------------------------------- AES-128 */
function aesTheory(title: string, v: Record<string, any>): string | null {
  if (title.startsWith('Overview'))
    return title.includes('Decrypt')
      ? 'AES-128 decryption reverses every cipher operation using the round keys in reverse order (K10 down to K0): initial AddRoundKey(K10), 9 inverse rounds (InvShiftRows → InvSubBytes → AddRoundKey → InvMixColumns), and a final round 10 without InvMixColumns to recover the original 16-byte plaintext.'
      : 'AES-128 (Advanced Encryption Standard, FIPS 197) is the modern global symmetric block cipher. It operates on a 128-bit (16-byte) 4×4 State matrix with a 128-bit key across 10 rounds: Key Expansion produces 11 round keys (K0…K10), followed by initial AddRoundKey(K0), 9 full rounds (SubBytes, ShiftRows, MixColumns, AddRoundKey), and final round 10 without MixColumns.';
  if (title.startsWith('Key Expansion — Initial K0'))
    return 'Split the original 16-byte key into four 4-byte words (W0…W3), forming round key K0. Every subsequent round key K1…K10 is derived recursively from the previous one using RotWord, SubWord, and the round constant Rcon.';
  if (title.startsWith('Key Expansion →'))
    return `Derive round key K${v.round}: take the previous last word W${v.round * 4 - 1}, rotate its bytes left by 1 (RotWord), pass each byte through the AES S-Box (SubWord), XOR the first byte with Rcon[${v.round}], then XOR sequentially with the four words of K${v.round - 1} to produce K${v.round}.`;
  if (title.startsWith('Load '))
    return 'Arrange the 16 input bytes into the 4×4 State matrix in column-major order: bytes 0–3 fill column 0, bytes 4–7 fill column 1, bytes 8–11 fill column 2, and bytes 12–15 fill column 3.';
  if (title.startsWith('Initial AddRoundKey'))
    return `Before entering the rounds, XOR every byte of the State matrix with the corresponding byte of round key K${v.keyIdx}. This whitens the input with key material right from step zero.`;
  if (title.includes('InvSubBytes'))
    return 'InvSubBytes replaces every byte of the State using the Inverse AES S-Box (16×16 lookup table indexed by high nibble = row, low nibble = column), undoing the non-linear SubBytes layer.';
  if (title.includes('SubBytes'))
    return 'SubBytes replaces every byte of the State using the non-linear AES S-Box (16×16 lookup table: high nibble selects the row, low nibble selects the column). This confusion step resists differential and linear cryptanalysis.';
  if (title.includes('InvShiftRows'))
    return 'InvShiftRows cyclically rotates each row of the State matrix to the right by its row index (0, 1, 2, 3 bytes), reversing ShiftRows.';
  if (title.includes('ShiftRows'))
    return 'ShiftRows cyclically rotates each row of the State matrix to the left by its row index: row 0 unchanged, row 1 by 1 byte, row 2 by 2 bytes, row 3 by 3 bytes. This spreads bytes across different columns before MixColumns (diffusion).';
  if (title.includes('InvMixColumns'))
    return 'InvMixColumns multiplies each column by the inverse MDS matrix [0E 0B 0D 09; 09 0E 0B 0D; 0D 09 0E 0B; 0B 0D 09 0E] in GF(2⁸) modulo 0x11B, completely inverting MixColumns.';
  if (title.includes('MixColumns'))
    return 'MixColumns multiplies each 4-byte column by the fixed MDS matrix [02 03 01 01; 01 02 03 01; 01 01 02 03; 03 01 01 02] in GF(2⁸) modulo 0x11B (x⁸ + x⁴ + x³ + x + 1), where addition is XOR. Every output byte depends on all 4 input bytes of its column.';
  if (title.includes('AddRoundKey'))
    return `AddRoundKey XORs each byte of the 4×4 State with the corresponding byte of round key K${v.keyIdx}.`;
  if (title.startsWith('Final Plaintext'))
    return 'AES-128 decryption complete! The recovered 16-byte plaintext matches the original input block.';
  if (title.startsWith('Final Ciphertext'))
    return 'AES-128 encryption complete! Click Use Output in the top bar to load this ciphertext hex and run decryption with the same 16-byte key.';
  return null;
}

/* ------------------------------------------------------------------- notes */
const NOTES_EN: Record<string, string> = {
  'AES-128 يعالج كتلة واحدة (16 بايت / 128 بت): تم استخدام أول 16 بايت فقط.': 'AES-128 processes one 128-bit (16-byte) block: only the first 16 bytes were used.',
  'النص أقصر من 16 بايت: تمت إضافة أصفار (Zero Padding) لإكمال الكتلة.': 'The input is shorter than 16 bytes: zero padding was added to fill the 128-bit block.',
  'مفتاح AES-128 يجب أن يكون 16 بايت (128 بت): تم القص / الإكمال بأصفار.': 'AES-128 requires a 16-byte (128-bit) key: it was trimmed / zero-padded.',
  'تم اشتقاق المفاتيح السرية (a, b) تلقائياً من النص المدخل. يمكنك كتابة رقمين مثل "6,15" لاختيارهما مباشرة.': 'Private keys (a, b) were derived automatically from the Plaintext input. Enter two numbers like "6,15" to pick them directly.',
  'DES يشفّر كتلة واحدة (64 بت): تم استخدام أول 8 بايت فقط من النص.': 'DES encrypts one 64-bit block: only the first 8 bytes of the text were used.',
  'النص أقصر من 8 بايت: تمت إضافة أصفار (Zero Padding) لإكمال الكتلة.': 'The text is shorter than 8 bytes: zeros (zero padding) were added to complete the block.',
  'المفتاح يجب أن يكون 8 بايت: تم القص / الإكمال بأصفار.': 'The key must be 8 bytes: it was trimmed / completed with zeros.',
  'SHA-1 دالة Hash بدون مفتاح: حقل المفتاح غير مستخدم.': 'SHA-1 is a keyless hash function: the key field is not used.',
  'الرسالة أطول من 55 بايت: تم استخدام أول 55 بايت فقط ليبقى الشرح في كتلة واحدة (512 بت).': 'The message is longer than 55 bytes: only the first 55 bytes were used so the explanation stays in one 512-bit block.',
  'تم استخدام أول 8 بايت فقط (كل بايت = خطوة تشفير مستقلة).': 'Only the first 8 bytes were used (each byte = one independent encryption step).',
  'النص فارغ: تم استخدام بايت صفري واحد.': 'The text is empty: one zero byte was used.',
  'القيمتان المدخلتان ليستا عددين أوليين مناسبين (p·q > 255): تم اشتقاق p,q من الـ Seed.': 'The two entered values are not suitable primes (p·q > 255): p and q were derived from the seed.',
  'الصيغة المتوقعة «p,q» (عددان أوليان). تم اشتقاق p,q من الـ Seed تلقائياً.': 'Expected format "p,q" (two primes). p and q were derived from the seed automatically.',
  'المفتاح فارغ: تم استخدام بايت صفري واحد.': 'The key is empty: one zero byte was used.',
  'تم استخدام أول 24 بايت من النص لتبقى الأنيميشن مقروءة.': 'Only the first 24 bytes of the text were used so the animation stays readable.',
  'النص فارغ: لا توجد بايتات لمرحلة PRGA.': 'The text is empty: there are no bytes for the PRGA stage.',
  'تم استخدام أول 64 بايت (كتلة Keystream واحدة).': 'Only the first 64 bytes were used (one keystream block).',
  'المفتاح أطول من 32 بايت: تم القص.': 'The key is longer than 32 bytes: it was trimmed.',
  'المفتاح أقصر من 32 بايت (256 بت): تمت إضافة أصفار للإكمال.': 'The key is shorter than 32 bytes (256 bits): zeros were added to complete it.',
  'الـ Nonce مشتق تلقائياً من الـ Seed، وقيمة العدّاد Counter تساوي 1.': 'The nonce is derived automatically from the seed, and the block counter equals 1.',
};

export function noteEn(note: string): string | null {
  return NOTES_EN[note] ?? null;
}
