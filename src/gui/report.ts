// Standalone bilingual Study Guide & Printable PDF Report generator.
// Opens a rich, self-contained HTML lecture page in a new tab with full theory,
// official algorithm constants, live step-by-step trace, language toggle, and PDF export.
import type { AlgoId, AlgoRun, CipherMode } from '../algorithms';
import { bytesToHex, hex2, hex8 } from '../algorithms/bits';
import { IP, FP, E, P, PC1, PC2, SHIFTS, SBOX as DES_SBOX } from '../algorithms/des';
import { INV_MIX_MAT, INV_SBOX as AES_INV_SBOX, MIX_MAT, RCON as AES_RCON, SBOX as AES_SBOX } from '../algorithms/aes';
import { H_INIT, KS as SHA1_KS } from '../algorithms/sha1';
import { COLS as CHA_COLS, CONST as CHA_CONST, DIAG as CHA_DIAG } from '../algorithms/chacha20';
import { noteEn, theoryEn } from './i18n-theory';

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

interface AlgoLecture {
  fullName: string;
  standard: string;
  category: string;
  blockSize: string;
  keySize: string;
  rounds: string;
  structure: string;
  status: string;
  statusTone: 'ok' | 'warn' | 'bad';
  summaryEn: string;
  summaryAr: string;
  concepts: { title: string; en: string; ar: string }[];
  securityEn: string;
  securityAr: string;
  pseudocode: string;
}

const LECTURES: Record<AlgoId, AlgoLecture> = {
  des: {
    fullName: 'DES — Data Encryption Standard',
    standard: 'FIPS 46-3 (1977, withdrawn 2005)',
    category: 'Symmetric Block Cipher',
    blockSize: '64 bits (8 bytes)',
    keySize: '64 bits (56 effective + 8 parity)',
    rounds: '16 Feistel rounds',
    structure: 'Feistel Network',
    status: 'Deprecated (too short key)',
    statusTone: 'bad',
    summaryEn:
      'Think of DES as a classic 16-floor shuffling machine built around the Feistel structure. Because it only modifies half of the 64-bit block at a time using XOR with a complex round function f(R, K), the exact same machine can decrypt simply by feeding the 16 subkeys in reverse order (K16 down to K1). Its real security comes from the eight non-linear S-Boxes (confusion) paired with the P permutation (diffusion).',
    summaryAr:
      'تخيّل خوارزمية DES كآلة خلط كلاسيكية مكوّنة من 16 طابقاً مبنية على هيكل Feistel. جمال هذا التصميم أنه يغيّر نصف الكتلة فقط في كل جولة عبر عملية XOR مع دالة الجولة f(R, K)، مما يجعل فك التشفير يتم بنفس الخوارزمية تماماً بمجرّد عكس ترتيب المفاتيح الفرعية (من K16 إلى K1). سر قوة الخوارزمية هو الجمع بين صناديق S-Box غير الخطية (Confusion) وجدول التبديل P (Diffusion).',
    concepts: [
      {
        title: 'Key Schedule (PC-1 → Shifts → PC-2)',
        en: 'Drops 8 parity bits (positions 8, 16, …, 64) via PC-1 leaving 56 bits split into C0 and D0 (28 bits each). Both halves rotate left cyclically by 1 or 2 bits per round, and PC-2 compresses 56 bits down to a 48-bit round subkey Kn.',
        ar: 'يُسقط جدول PC-1 ثماني بتات زوجية (8، 16، …، 64) ليترك 56 بت تُقسم إلى نصفين C0 و D0 (28 بت لكل نصف). يُزاح النصفان دائرياً لليسار بمقدار 1 أو 2 بت حسب الجولة، ثم يختار PC-2 منها 48 بت لتكوين المفتاح الفرعي Kn.',
      },
      {
        title: 'The Round Function f(R, K)',
        en: '1) Expansion E stretches 32 bits of R into 48 bits by duplicating edge bits. 2) XOR mixes the expanded block with the 48-bit subkey Kn. 3) Eight S-Boxes compress 48 bits back to 32 bits (outer 2 bits pick the row 0–3, inner 4 bits pick the column 0–15). 4) Permutation P scatters the 32 bits across the next round.',
        ar: '1) التوسيع E يمدّد 32 بت من R إلى 48 بت بتكرار بتات الأطراف. 2) عملية XOR تمزج الناتج مع المفتاح الفرعي Kn. 3) صناديق S-Box الثمانية تضغط 48 بت إلى 32 بت (البت الأول والأخير للصف 0–3، والبتات الـ 4 الوسطى للعمود 0–15). 4) التبديل P يوزع الـ 32 بت على صناديق الجولة التالية.',
      },
      {
        title: 'Final Swap & Decryption Symmetry',
        en: 'After round 16, L16 and R16 are swapped into R16‖L16 before applying IP⁻¹. That single swap makes decryption structurally identical to encryption when keys are reversed.',
        ar: 'بعد الجولة 16 نبدّل النصفين ليصبح الترتيب R16‖L16 قبل تطبيق IP⁻¹. هذا التبديل البسيط هو السبب في أن فك التشفير يطابق التشفير تماماً عند عكس المفاتيح.',
      },
    ],
    securityEn:
      'A 56-bit key space (2⁵⁶ ≈ 7.2 × 10¹⁶ keys) can be brute-forced by modern hardware in hours or less. DES is studied today as the historical foundation of block cipher design and replaced in practice by AES.',
    securityAr:
      'مساحة المفتاح الفعلي (56 بت) لم تعد آمنة ويمكن كسرها بالبحث الشامل (Brute Force) على الأجهزة الحديثة. لذلك تُدرَّس DES اليوم لفهم أسس التشفير الكتلي فقط، وحلّت محلها AES.',
    pseudocode: `K[1..16] = KeySchedule(key64)          // PC-1 -> 16 Left Shifts -> PC-2
L, R     = split(IP(block64))          // 32 bits each
for r in 1..16:
    kr   = K[r] if ENCRYPT else K[17 - r]
    f    = P( SBoxes( E(R) XOR kr ) )
    L, R = R, (L XOR f)
output64 = IP_inv( R || L )            // Final swap before IP⁻¹`,
  },

  aes: {
    fullName: 'AES-128 — Advanced Encryption Standard',
    standard: 'FIPS 197 (Rijndael, 2001)',
    category: 'Symmetric Block Cipher',
    blockSize: '128 bits (16 bytes, 4×4 State)',
    keySize: '128 bits (also 192 / 256-bit)',
    rounds: '10 rounds (11 round keys)',
    structure: 'Substitution–Permutation Network (SPN)',
    status: 'Secure (Global Standard)',
    statusTone: 'ok',
    summaryEn:
      'AES-128 is the backbone of modern secure communication (TLS, Wi-Fi WPA3, disk encryption, banking). Unlike DES’s Feistel structure, AES transforms the entire 16-byte State matrix simultaneously in every round using four mathematically clean layers: SubBytes (non-linear S-Box over GF(2⁸)), ShiftRows (row rotation), MixColumns (column mixing via an MDS matrix in GF(2⁸)), and AddRoundKey (key XOR).',
    summaryAr:
      'تُعد خوارزمية AES-128 العمود الفقري للأمان الرقمي في العالم اليوم (TLS، شبكات الواي فاي WPA3، تشفير الأقراص والبنوك). على عكس DES، تعدّل AES المصفوفة الكاملة (State بحجم 4×4 بايت) في كل جولة عبر أربع طبقات رياضية دقيقة: SubBytes (تبديل غير خطي عبر S-Box)، ShiftRows (تدوير الصفوف)، MixColumns (خلط الأعمدة بمصفوفة MDS في حقل GF(2⁸))، و AddRoundKey (XOR مع مفتاح الجولة).',
    concepts: [
      {
        title: 'Column-Major 4×4 State Matrix',
        en: 'The 16 input bytes fill the State top-to-bottom, column-by-column: byte 0..3 go into column 0, bytes 4..7 into column 1, and so on (State[row, col] = input[col·4 + row]).',
        ar: 'تُعبّأ البايتات الـ 16 داخل مصفوفة State عموداً تلو الآخر: البايتات 0–3 في العمود الأول، 4–7 في الثاني، وهكذا.',
      },
      {
        title: 'GF(2⁸) Arithmetic & Irreducible Polynomial',
        en: 'Every byte represents a degree-7 polynomial over GF(2). Addition is bitwise XOR. Multiplication is performed modulo m(x) = x⁸ + x⁴ + x³ + x + 1 (hex 0x11B). Doubling (xtime) shifts left by 1 bit and XORs with 0x1B if the high bit overflows.',
        ar: 'كل بايت يمثّل كثير حدود من الدرجة 7 فوق GF(2). الجمع هو عملية XOR، والضرب يتم مع باقي القسمة على كثير الحدود غير القابل للاختزال x⁸ + x⁴ + x³ + x + 1 (بالست عشري 0x11B).',
      },
      {
        title: 'Why Round 10 Omits MixColumns',
        en: 'Skipping MixColumns in the final round does not weaken security (an attacker could invert a keyless final linear layer anyway) and makes the decryption cipher symmetric with encryption.',
        ar: 'حذف MixColumns في الجولة الأخيرة لا يقلّل الأمان إطلاقاً لأنها عملية خطية بدون مفتاح يمكن لأي شخص عكسها، كما أنه يجعل هيكل فك التشفير متماثلاً مع التشفير.',
      },
      {
        title: 'Key Expansion (RotWord, SubWord, Rcon)',
        en: 'Expands the 16-byte key (W0..W3) into 44 four-byte words (W0..W43) producing 11 round keys K0..K10. Every 4th word rotates left, passes through the S-Box, and XORs with round constant Rcon[r] to eliminate key symmetry.',
        ar: 'تُوسّع المفتاح الأصلي (16 بايت = 4 كلمات) إلى 44 كلمة تشكّل 11 مفتاحاً فرعياً K0…K10. كل رابع كلمة تُدوَّر لليسار (RotWord) وتمرّ على S-Box ثم تُجمع بـ XOR مع ثابت الجولة Rcon[r] لكسر أي تماثل.',
      },
    ],
    securityEn:
      'AES-128 has no practical attack faster than exhaustive search (2¹²⁸ keys). In production, always pair AES with an authenticated mode such as AES-GCM or AES-CCM rather than raw single-block ECB.',
    securityAr:
      'لا يوجد هجوم عملي يكسر AES-128 أسرع من البحث الشامل (2¹²⁸ مفتاحاً). في التطبيقات الفعلية يجب دائماً استخدامها ضمن وضع تشغيل موثّق مثل AES-GCM وليس على كتلة مفردة (ECB).',
    pseudocode: `K[0..10] = KeyExpansion(key128)
State    = loadColumnMajor(block128)
State    = AddRoundKey(State, K[0])
for r in 1..9:
    State = SubBytes(State)
    State = ShiftRows(State)
    State = MixColumns(State)
    State = AddRoundKey(State, K[r])
State = SubBytes(State)
State = ShiftRows(State)
State = AddRoundKey(State, K[10])
return unloadColumnMajor(State)`,
  },

  sha1: {
    fullName: 'SHA-1 — Secure Hash Algorithm 1',
    standard: 'FIPS 180-4 (1995, deprecated for collisions)',
    category: 'Cryptographic Hash Function (One-Way)',
    blockSize: '512 bits (64 bytes)',
    keySize: 'None (keyless)',
    rounds: '80 compression rounds',
    structure: 'Merkle–Damgård Construction',
    status: 'Deprecated (collision broken)',
    statusTone: 'bad',
    summaryEn:
      'SHA-1 is a one-way digital fingerprint generator: no matter how long your message is, it always outputs a fixed 160-bit (40 hex char) digest. There is no decryption or key. Changing even a single bit of the input triggers the Avalanche Effect, flipping roughly 50% of the output bits.',
    summaryAr:
      'دالة SHA-1 هي آلة لبصمة رقمية أحادية الاتجاه (One-Way): مهما كان طول رسالتك، تُخرج دائماً بصمة ثابتة بطول 160 بت (40 خانة ست عشرية). لا يوجد مفتاح ولا فك تشفير. تغيير بت واحد فقط في الرسالة يُغيّر نحو 50% من بتات البصمة (تأثير الانهيار Avalanche Effect).',
    concepts: [
      {
        title: 'Padding to 512 Bits',
        en: 'Append a single "1" bit (byte 0x80), pad with zeros until length ≡ 448 (mod 512), and append the original message bit-length as a 64-bit big-endian integer.',
        ar: 'نضيف بت "1" بعد الرسالة (بايت 0x80)، ثم أصفاراً حتى يصبح الطول 448 بت (mod 512)، وأخيراً نضع طول الرسالة الأصلي بالبت كعدد Big-Endian من 64 بت.',
      },
      {
        title: 'Message Schedule (16 → 80 words)',
        en: 'The 512-bit block splits into 16 32-bit words W0..W15. Words W16..W79 are expanded via: Wt = ROTL¹(Wt-3 ⊕ Wt-8 ⊕ Wt-14 ⊕ Wt-16).',
        ar: 'تُقسم الكتلة إلى 16 كلمة (W0…W15) بطول 32 بت، ثم تُولّد الكلمات W16…W79 بالعلاقة: Wt = ROTL¹(Wt-3 ⊕ Wt-8 ⊕ Wt-14 ⊕ Wt-16).',
      },
      {
        title: '4 Stages × 20 Rounds (Ch, Parity, Maj, Parity)',
        en: 'Five 32-bit registers (A, B, C, D, E) start at H0..H4 and mix across 80 rounds using a stage-specific boolean function f and constant K. Afterward, A..E are added back (mod 2³²) to H0..H4.',
        ar: 'تبدأ 5 سجلات (A, B, C, D, E) بالقيم الابتدائية H0…H4 وتختلط عبر 80 جولة باستخدام دالة منطقية f وثابت K خاص بكل مرحلة. في النهاية تُجمع مع H0…H4 لتعطي البصمة.',
      },
    ],
    securityEn:
      'Practical collision attacks against SHA-1 were demonstrated in 2017 (SHAttered). Do not use SHA-1 for TLS certificates or digital signatures; use SHA-256 or SHA-3 instead.',
    securityAr:
      'تم إثبات هجمات التصادم (Collision Attacks) ضد SHA-1 عملياً عام 2017 (هجوم SHAttered). يجب استخدام SHA-256 أو SHA-3 بدلاً منها في الشهادات والتواقيع الرقمية.',
    pseudocode: `padded = padTo512(msg)                // msg || 0x80 || 0x00* || bitLen64
W[0..15] = split32BE(padded)
for t in 16..79: W[t] = ROTL(W[t-3] ^ W[t-8] ^ W[t-14] ^ W[t-16], 1)
A, B, C, D, E = H0, H1, H2, H3, H4
for t in 0..79:
    TEMP = (ROTL(A, 5) + f(t, B, C, D) + E + K[stage(t)] + W[t]) mod 2^32
    A, B, C, D, E = TEMP, A, ROTL(B, 30), C, D
return (H0+A) || (H1+B) || (H2+C) || (H3+D) || (H4+E)`,
  },

  rsa: {
    fullName: 'RSA — Rivest–Shamir–Adleman',
    standard: 'PKCS #1 / RFC 8017 (1977)',
    category: 'Asymmetric Public-Key Cipher',
    blockSize: 'Modulus n (byte-by-byte in this educational lab)',
    keySize: '2048–4096 bits in practice (small primes here)',
    rounds: 'Modular exponentiation (Square-and-Multiply)',
    structure: 'Integer Factorization Hardness',
    status: 'Secure with OAEP & ≥ 2048-bit keys',
    statusTone: 'ok',
    summaryEn:
      'RSA solved one of history’s hardest problems: how can two strangers exchange secret messages without ever meeting to share a key? It uses a mathematically linked key pair — a Public Key (e, n) to lock/encrypt and a Private Key (d, n) to unlock/decrypt. Anyone can multiply p × q to get n, but reversing it (factoring n back into p and q) is infeasible for huge primes.',
    summaryAr:
      'حلّت خوارزمية RSA واحدة من أصعب مشاكل التاريخ: كيف يتبادل شخصان رسائل سرية دون أن يتفقا على مفتاح مسبقاً؟ تستخدم زوجاً من المفاتيح: مفتاح عام (e, n) للتشفير ومفتاح خاص (d, n) لفك التشفير. ضرب عددين أوليين p × q سهل جداً، لكن تحليل n إلى عوامله الأولية p و q صعب جداً عندما تكون الأعداد ضخمة.',
    concepts: [
      {
        title: 'Key Generation Equations',
        en: '1) Pick two distinct primes p and q. 2) Compute n = p × q and Euler’s totient φ(n) = (p − 1)(q − 1). 3) Choose public exponent e such that gcd(e, φ(n)) = 1 (usually 65537). 4) Compute private exponent d = e⁻¹ mod φ(n) using the Extended Euclidean Algorithm.',
        ar: '1) اختر عددين أوليين مختلفين p و q. 2) احسب n = p × q ودالة أويلر φ(n) = (p−1)(q−1). 3) اختر e بحيث gcd(e, φ(n)) = 1 (غالباً 65537). 4) احسب d = e⁻¹ mod φ(n) بخوارزمية إقليدس الموسعة.',
      },
      {
        title: 'Square-and-Multiply Modular Exponentiation',
        en: 'Computing M^e directly creates astronomically huge numbers. Instead we scan bits of e from left to right: always square r = r² mod n, and whenever the bit is 1, multiply r = (r · M) mod n. This runs in O(log e) steps while keeping numbers small.',
        ar: 'حساب M^e مباشرةً يُنتج أرقاماً هائلة الحجم. لذلك نستخدم التربيع والضرب: نقرأ بتات الأس e من اليسار؛ نربّع دائماً r = r² mod n، وإذا كان البت 1 نضرب في M مع mod n في كل خطوة.',
      },
    ],
    securityEn:
      'This visualizer shows textbook RSA with small primes for learning. Real systems MUST use 2048+ bit keys and randomized padding (OAEP for encryption, PSS for signatures) to prevent deterministic and algebraic attacks.',
    securityAr:
      'يعرض المختبر هنا RSA التعليمية بأعداد صغيرة للتوضيح. الأنظمة الحقيقية يجب أن تستخدم مفاتيح بطول 2048 بت على الأقل مع حشو عشوائي (OAEP للتشفير و PSS للتواقيع).',
    pseudocode: `// Key Generation
n = p * q;  phi = (p - 1) * (q - 1)
e = choose coprime to phi             // usually 65537
d = modInverse(e, phi)                // Extended Euclid: e*d ≡ 1 (mod phi)

// Encryption & Decryption
C = modPow(M, e, n)                   // Public key (e, n)
M = modPow(C, d, n)                   // Private key (d, n)`,
  },

  dh: {
    fullName: 'Diffie–Hellman Key Exchange (DH)',
    standard: 'RFC 2631 / RFC 3526 (1976)',
    category: 'Asymmetric Key Agreement Protocol',
    blockSize: 'Field prime p',
    keySize: '2048+ bit prime (or Elliptic Curve ECDH)',
    rounds: '1 exchange (A ⇄ B)',
    structure: 'Discrete Logarithm Problem (DLP)',
    status: 'Secure when authenticated (TLS / SSH)',
    statusTone: 'ok',
    summaryEn:
      'Diffie–Hellman does not encrypt text directly — instead, it lets Alice and Bob magically agree on the SAME secret number S over a completely public, eavesdropped channel! Think of mixing paint colors: both start with public yellow (p, g), each mixes in a secret color (a or b), they swap the mixtures (A and B), then each adds their own secret again — both end up with the exact same final color g^(ab) mod p!',
    summaryAr:
      'بروتوكول Diffie–Hellman لا يشفّر نصاً مباشرةً، بل يسمح لطرفين (Alice و Bob) بالاتفاق على نفس الرقم السري S عبر قناة مراقَبة بالكامل دون إرسال السر نفسه! تشبه الفكرة خلط الألوان: يبدأ الطرفان بلون عام (p, g)، كل طرف يضيف لونه السري (a أو b)، يتبادلان الخليطين (A و B)، ثم يضيف كل طرف لونه السري مرة أخرى ليحصلا معاً على نفس النتيجة تماماً: g^(ab) mod p.',
    concepts: [
      {
        title: 'Discrete Logarithm Hardness',
        en: 'Given (p, g, a), computing A = g^a mod p is fast. Given only (p, g, A) that Eve sees on the wire, finding a is the Discrete Logarithm Problem — practically impossible for large safe primes.',
        ar: 'معرفة (p, g, a) تجعل حساب A = g^a mod p سريعاً جداً، لكن معرفة (p, g, A) فقط (وهو ما يراه المتنصّت Eve) لا تكفي لاستنتاج a بسبب صعوبة مسألة اللوغاريتم المتقطع.',
      },
      {
        title: 'Primitive Root Generator g',
        en: 'Ideally g is a primitive root modulo p (order p − 1), meaning powers of g cycle through all values 1…(p − 1) so the key space is maximized.',
        ar: 'يُفضّل أن يكون g مولّداً بدائياً (Primitive Root) برتبة p − 1 ليغطّي جميع القيم الممكنة من 1 إلى p − 1 ويوسّع فضاء المفاتيح.',
      },
      {
        title: 'Man-in-the-Middle (MITM) Risk',
        en: 'Unauthenticated DH cannot verify who sent A or B. An active attacker Eve could intercept both and establish separate keys with Alice and Bob. Real protocols like TLS authenticate DH exchanges with digital certificates.',
        ar: 'بروتوكول DH الأساسي لا يتحقق من هوية الطرف الآخر، لذا فهو عرضة لهجوم Man-in-the-Middle. لهذا يُدمج دائماً في TLS مع شهادات وتواقيع رقمية.',
      },
    ],
    securityEn:
      'Modern deployments typically use Ephemeral Elliptic-Curve Diffie–Hellman (ECDHE, e.g., X25519) for smaller keys, faster handshakes, and Perfect Forward Secrecy (PFS).',
    securityAr:
      'الأنظمة الحديثة تعتمد غالباً على ECDHE (مثل منحنى X25519) للحصول على سرعة أعلى ومفاتيح أصغر وميزة السرية الأمامية الكاملة (Perfect Forward Secrecy).',
    pseudocode: `// Publicly agree on prime p and generator g
Alice chooses secret a  ->  A = g^a mod p  (sends A to Bob)
Bob   chooses secret b  ->  B = g^b mod p  (sends B to Alice)
// Eve only sees: p, g, A, B

Alice computes S = B^a mod p = g^(ab) mod p
Bob   computes S = A^b mod p = g^(ab) mod p   // Identical!`,
  },

  rc4: {
    fullName: 'RC4 — Rivest Cipher 4',
    standard: 'Ron Rivest (1987) / RFC 7465 (prohibited in TLS)',
    category: 'Symmetric Stream Cipher',
    blockSize: '1 byte at a time (stream)',
    keySize: '1–256 bytes (variable)',
    rounds: 'KSA: 256 swaps + PRGA: 1 swap per byte',
    structure: '256-byte Permutation Table (S-Box)',
    status: 'Broken / Deprecated',
    statusTone: 'bad',
    summaryEn:
      'RC4 is famously simple and fast — its entire algorithm fits in ~15 lines of code! It works like shuffling a 256-card deck (array S) using your secret key (KSA phase), then drawing cards forever to create a pseudo-random keystream (PRGA phase) that is XORed byte-by-byte with the plaintext. Because XOR is its own inverse, decrypting is identical to encrypting.',
    summaryAr:
      'تشتهر RC4 ببساطتها وسرعتها المذهلة — خوارزميتها بالكامل لا تتعدى 15 سطراً برمجياً! تشبه خلط رزمة من 256 ورقة (المصفوفة S) باستخدام المفتاح (مرحلة KSA)، ثم سحب بايتات تدفق المفتاح باستمرار (مرحلة PRGA) وجمعها بـ XOR مع النص بايت ببايت. لأن XOR عكس نفسها، فالتشفير وفك التشفير متطابقان.',
    concepts: [
      {
        title: 'KSA — Key Scheduling Algorithm',
        en: 'Initializes S[0..255] = 0..255, then walks i from 0 to 255 updating j = (j + S[i] + K[i mod len]) mod 256 and swapping S[i] with S[j].',
        ar: 'تُهيّئ المصفوفة S بالقيم 0…255، ثم لكل i من 0 إلى 255 تحسب j = (j + S[i] + K[i mod len]) mod 256 وتبدّل S[i] مع S[j].',
      },
      {
        title: 'PRGA — Pseudo-Random Generation Algorithm',
        en: 'For each message byte: i = (i+1) mod 256, j = (j+S[i]) mod 256, swap S[i] and S[j], and output keystream byte K = S[(S[i]+S[j]) mod 256]. Ciphertext byte C = P ⊕ K.',
        ar: 'لكل بايت من النص: i = (i+1) mod 256 و j = (j+S[i]) mod 256، نبدّل S[i] و S[j]، ونستخرج بايت التدفق K = S[(S[i]+S[j]) mod 256] لنحسب C = P ⊕ K.',
      },
    ],
    securityEn:
      'Statistical biases in the early bytes of RC4’s keystream led to practical attacks (WEP, TLS RC4). RFC 7465 formally bans RC4 from TLS. Modern systems replace it with ChaCha20 or AES-GCM.',
    securityAr:
      'الانحيازات الإحصائية في البايتات الأولى من تدفق RC4 أدت لهجمات عملية شهيرة (مثل كسر WEP)، وحظرها معيار RFC 7465 رسمياً من TLS. البديل الحديث هو ChaCha20 أو AES-GCM.',
    pseudocode: `// 1. KSA
S = [0, 1, 2, ..., 255];  j = 0
for i in 0..255:
    j = (j + S[i] + key[i mod len(key)]) mod 256
    swap(S[i], S[j])

// 2. PRGA
i = 0;  j = 0
for each byte P in input:
    i = (i + 1) mod 256;  j = (j + S[i]) mod 256
    swap(S[i], S[j])
    K = S[(S[i] + S[j]) mod 256]
    emit (P XOR K)`,
  },

  chacha20: {
    fullName: 'ChaCha20',
    standard: 'RFC 8439 (Daniel J. Bernstein, 2008)',
    category: 'Modern Symmetric Stream Cipher (ARX)',
    blockSize: '512 bits (64 bytes keystream block)',
    keySize: '256 bits (32 bytes)',
    rounds: '20 rounds (10 column + 10 diagonal)',
    structure: '4×4 Matrix of 32-bit Words (ARX)',
    status: 'Secure (TLS 1.3 & WireGuard)',
    statusTone: 'ok',
    summaryEn:
      'ChaCha20 is the modern champion of software-friendly stream ciphers — used everywhere from TLS 1.3 on your phone to WireGuard VPN. It uses NO lookup tables or S-Boxes at all, relying purely on three constant-time CPU instructions: 32-bit Add, Rotate-left, and XOR (ARX). That makes it blindingly fast AND naturally immune to cache-timing side-channel attacks.',
    summaryAr:
      'تُعد خوارزمية ChaCha20 نجمة التشفير التدفقي الحديث — مستخدمة في TLS 1.3 و WireGuard VPN. لا تحتوي على أي جداول بحث (S-Box)، بل تعتمد فقط على ثلاث عمليات أساسية: الجمع (Add)، والإزاحة الدائرية (Rotate)، و XOR — اختصاراً ARX — مما يجعلها فائقة السرعة ومقاومة طبيعياً لهجمات التوقيت (Timing Attacks).',
    concepts: [
      {
        title: 'The 4×4 State Layout (16 × 32-bit words)',
        en: 'Row 0 holds the ASCII constant "expand 32-byte k" (0x61707865, 0x3320646e, 0x79622d32, 0x6b206574). Rows 1–2 hold the 256-bit key (8 little-endian words). Row 3 holds a 32-bit block counter plus a 96-bit nonce (3 words).',
        ar: 'الصف 0 يحتوي الثوابت النصية "expand 32-byte k"، الصفّان 1 و 2 يحتويان المفتاح (8 كلمات)، والصف 3 يحتوي عدّاد الكتلة (كلمة واحدة) و الـ Nonce (3 كلمات).',
      },
      {
        title: 'The Quarter Round (ARX)',
        en: 'Operates on four words (a, b, c, d) in 4 lines using rotation amounts 16, 12, 8, and 7. Odd rounds run on columns; even rounds run on diagonals.',
        ar: 'تعمل على 4 كلمات (a, b, c, d) في 4 أسطر بمقادير تدوير 16، 12، 8، 7. الجولات الفردية تطبق على الأعمدة، والزوجية على الأقطار.',
      },
      {
        title: 'Feed-Forward Addition (Irreversibility)',
        en: 'After 20 rounds, the working state is added word-by-word (mod 2³²) to the original state. Without this feed-forward addition, an attacker knowing a keystream block could run the 20 rounds backward and steal the key!',
        ar: 'بعد الجولات العشرين نجمع الحالة الناتجة مع الحالة الأصلية (mod 2³²). لولا هذه الخطوة لأمكن عكس الجولات واستنتاج المفتاح من كتلة واحدة.',
      },
    ],
    securityEn:
      'ChaCha20 provides full 256-bit security. CRITICAL RULE: never reuse the same (key, nonce) pair for two different messages — XORing the two ciphertexts cancels out the keystream and leaks the plaintexts. In practice it is paired with Poly1305 AEAD.',
    securityAr:
      'توفر ChaCha20 أماناً كاملاً بقوة 256 بت. قاعدة ذهبية: لا تعيد أبداً استخدام نفس (المفتاح + Nonce) مع رسالتين مختلفتين. وفي التطبيقات الفعلية تُدمج دائماً مع Poly1305 للتحقق من سلامة الرسالة.',
    pseudocode: `init = [CONST[0..3], keyLE[0..7], counter, nonceLE[0..2]]
work = copy(init)
for r in 1..10:                       // 10 double-rounds = 20 rounds
    QuarterRound(work, col 0, 1, 2, 3)
    QuarterRound(work, diag 0, 1, 2, 3)
out = (work + init) mod 2^32          // Feed-forward addition
keystream = serializeLE(out)          // 64 bytes
output = input XOR keystream`,
  },
};

/* ------------------------------ constant table HTML builders ------------------------------ */
function renderMatrix(title: string, vals: (string | number)[], cols: number, note?: string): string {
  const rows: string[] = [];
  for (let i = 0; i < vals.length; i += cols) {
    const cells = vals.slice(i, i + cols).map((v) => `<td>${esc(String(v))}</td>`).join('');
    rows.push(`<tr>${cells}</tr>`);
  }
  return `
    <div class="const-card">
      <div class="const-title">${esc(title)}</div>
      ${note ? `<div class="const-note">${esc(note)}</div>` : ''}
      <div class="tbl-wrap"><table class="num-tbl">${rows.join('')}</table></div>
    </div>`;
}

function renderHex16x16(title: string, table: number[], note?: string): string {
  const hdr = `<tr><th></th>${Array.from({ length: 16 }, (_, c) => `<th>${c.toString(16).toUpperCase()}</th>`).join('')}</tr>`;
  const body = Array.from({ length: 16 }, (_, r) => {
    const cells = Array.from({ length: 16 }, (_, c) => `<td>${hex2(table[r * 16 + c])}</td>`).join('');
    return `<tr><th>${r.toString(16).toUpperCase()}</th>${cells}</tr>`;
  }).join('');
  return `
    <div class="const-card full-span">
      <div class="const-title">${esc(title)}</div>
      ${note ? `<div class="const-note">${esc(note)}</div>` : ''}
      <div class="tbl-wrap"><table class="num-tbl sbox-tbl"><thead>${hdr}</thead><tbody>${body}</tbody></table></div>
    </div>`;
}

function buildConstantsHtml(algoId: AlgoId): string {
  switch (algoId) {
    case 'des': {
      const sboxes = DES_SBOX.map((box, i) => {
        const hdr = `<tr><th>R\\C</th>${Array.from({ length: 16 }, (_, c) => `<th>${c}</th>`).join('')}</tr>`;
        const rows = Array.from({ length: 4 }, (_, r) =>
          `<tr><th>${r}</th>${box.slice(r * 16, r * 16 + 16).map((v) => `<td>${v}</td>`).join('')}</tr>`,
        ).join('');
        return `<div class="const-card"><div class="const-title">S-Box S${i + 1}</div><div class="tbl-wrap"><table class="num-tbl sbox-tbl"><thead>${hdr}</thead><tbody>${rows}</tbody></table></div></div>`;
      }).join('');
      return `
        <div class="const-grid">
          ${renderMatrix('PC-1 (64 → 56 bits)', PC1, 7, 'Drops parity bits 8, 16, 24, 32, 40, 48, 56, 64.')}
          ${renderMatrix('PC-2 (56 → 48 bits)', PC2, 6, 'Compresses Cn‖Dn into 48-bit subkey Kn.')}
          ${renderMatrix('Left Shift Schedule (Rounds 1–16)', SHIFTS, 8, 'Circular left shift count for C and D per round.')}
          ${renderMatrix('Initial Permutation (IP)', IP, 8)}
          ${renderMatrix('Expansion Table (E: 32 → 48 bits)', E, 6)}
          ${renderMatrix('Permutation Table (P: 32 → 32 bits)', P, 4)}
          ${renderMatrix('Final Permutation (IP⁻¹)', FP, 8)}
        </div>
        <div class="sub-heading">DES S-Boxes (S1 – S8)</div>
        <div class="const-grid">${sboxes}</div>`;
    }
    case 'aes':
      return `
        <div class="const-grid">
          ${renderHex16x16('AES S-Box (SubBytes)', AES_SBOX, 'Indexed by [high nibble][low nibble] over GF(2⁸) modulo 0x11B.')}
          ${renderHex16x16('AES Inverse S-Box (InvSubBytes)', AES_INV_SBOX, 'Exact inverse mapping used during decryption.')}
          ${renderMatrix('Round Constants Rcon[1..10]', AES_RCON.slice(1).map((v) => `0x${hex2(v)}`), 5, 'XORed with the first byte of g(W[4r-1]) in Key Expansion.')}
          ${renderMatrix('MixColumns MDS Matrix', MIX_MAT.flat().map((v) => `0x${hex2(v)}`), 4, 'Multiplied per column in GF(2⁸) mod 0x11B.')}
          ${renderMatrix('InvMixColumns Inverse Matrix', INV_MIX_MAT.flat().map((v) => `0x${hex2(v)}`), 4, 'Exact inverse of MixColumns matrix in GF(2⁸).')}
        </div>`;
    case 'sha1':
      return `
        <div class="const-grid">
          ${renderMatrix('Initial Hash Values (H0 – H4)', H_INIT.map((v, i) => `H${i}: 0x${hex8(v)}`), 1)}
          ${renderMatrix('Stage Constants K (0–19, 20–39, 40–59, 60–79)', [
            `R 0–19 (Ch): 0x${hex8(SHA1_KS[0])}`,
            `R 20–39 (Parity): 0x${hex8(SHA1_KS[1])}`,
            `R 40–59 (Maj): 0x${hex8(SHA1_KS[2])}`,
            `R 60–79 (Parity): 0x${hex8(SHA1_KS[3])}`,
          ], 1)}
        </div>
        <div class="const-card">
          <div class="const-title">Boolean Round Functions f(t, B, C, D)</div>
          <ul class="formula-list">
            <li><strong>0 ≤ t ≤ 19 (Ch):</strong> <code>(B &amp; C) | ((~B) &amp; D)</code></li>
            <li><strong>20 ≤ t ≤ 39 (Parity):</strong> <code>B ^ C ^ D</code></li>
            <li><strong>40 ≤ t ≤ 59 (Maj):</strong> <code>(B &amp; C) | (B &amp; D) | (C &amp; D)</code></li>
            <li><strong>60 ≤ t ≤ 79 (Parity):</strong> <code>B ^ C ^ D</code></li>
          </ul>
        </div>`;
    case 'rsa':
      return `
        <div class="const-grid">
          ${renderMatrix('Candidate Public Exponents e', [65537, 257, 17, 5, 3], 5, 'First value < φ(n) satisfying gcd(e, φ(n)) = 1 is selected.')}
          <div class="const-card">
            <div class="const-title">Core RSA Formulas</div>
            <ul class="formula-list">
              <li><strong>Modulus:</strong> <code>n = p × q</code></li>
              <li><strong>Totient:</strong> <code>φ(n) = (p − 1)(q − 1)</code></li>
              <li><strong>Private key:</strong> <code>e · d ≡ 1 (mod φ(n))</code></li>
              <li><strong>Encrypt:</strong> <code>C = M^e mod n</code></li>
              <li><strong>Decrypt:</strong> <code>M = C^d mod n</code></li>
            </ul>
          </div>
        </div>`;
    case 'dh':
      return `
        <div class="const-card">
          <div class="const-title">Diffie–Hellman Protocol Formulas</div>
          <ul class="formula-list">
            <li><strong>Public parameters:</strong> prime <code>p</code> and base generator <code>g</code> (preferably primitive root: order <code>p − 1</code>)</li>
            <li><strong>Private keys:</strong> Alice picks <code>a ∈ [2, p−2]</code>, Bob picks <code>b ∈ [2, p−2]</code></li>
            <li><strong>Public keys:</strong> <code>A = g^a mod p</code> and <code>B = g^b mod p</code></li>
            <li><strong>Shared secret:</strong> <code>S = B^a mod p = A^b mod p = g^(ab) mod p</code></li>
          </ul>
        </div>`;
    case 'rc4':
      return `
        <div class="const-card">
          <div class="const-title">RC4 Core Parameters &amp; Operations</div>
          <ul class="formula-list">
            <li><strong>State array size:</strong> <code>S[0..255]</code> (256 bytes, initialized as identity <code>S[i] = i</code>)</li>
            <li><strong>KSA update:</strong> <code>j = (j + S[i] + K[i mod keyLen]) mod 256; swap(S[i], S[j])</code></li>
            <li><strong>PRGA update:</strong> <code>i = (i+1) mod 256; j = (j+S[i]) mod 256; swap(S[i], S[j])</code></li>
            <li><strong>Keystream byte:</strong> <code>KS = S[(S[i] + S[j]) mod 256]</code> → <code>out = in ⊕ KS</code></li>
          </ul>
        </div>`;
    case 'chacha20':
      return `
        <div class="const-grid">
          ${renderMatrix('Constants "expand 32-byte k"', CHA_CONST.map((v) => `0x${hex8(v)}`), 4, 'Words 0–3 of the 4×4 state matrix.')}
          ${renderMatrix('4×4 State Matrix Map', [
            '0: const', '1: const', '2: const', '3: const',
            '4: key[0]', '5: key[1]', '6: key[2]', '7: key[3]',
            '8: key[4]', '9: key[5]', '10: key[6]', '11: key[7]',
            '12: ctr', '13: nonce[0]', '14: nonce[1]', '15: nonce[2]',
          ], 4)}
          ${renderMatrix('Column Quarter-Round Indices', CHA_COLS.map((a) => `(${a.join(', ')})`), 4, 'Applied on odd rounds (1, 3, …, 19).')}
          ${renderMatrix('Diagonal Quarter-Round Indices', CHA_DIAG.map((a) => `(${a.join(', ')})`), 4, 'Applied on even rounds (2, 4, …, 20).')}
        </div>
        <div class="const-card">
          <div class="const-title">QuarterRound(a, b, c, d) — ARX Rotation Constants: 16, 12, 8, 7</div>
          <ul class="formula-list">
            <li>Line 1: <code>a += b; d ^= a; d &lt;&lt;&lt;= 16;</code></li>
            <li>Line 2: <code>c += d; b ^= c; b &lt;&lt;&lt;= 12;</code></li>
            <li>Line 3: <code>a += b; d ^= a; d &lt;&lt;&lt;= 8;</code></li>
            <li>Line 4: <code>c += d; b ^= c; b &lt;&lt;&lt;= 7;</code></li>
          </ul>
        </div>`;
  }
}

export interface ReportTheme {
  id: string;
  name: string;
  bg: string;
  bg2: string;
  surface: string;
  surface2: string;
  line: string;
  ink: string;
  mute: string;
  a1: string;
  a2: string;
  a3: string;
  a4: string;
  a5: string;
}

const DEFAULT_REPORT_THEME: ReportTheme = {
  id: 'cyan',
  name: 'Midnight Cyan',
  bg: '#050816',
  bg2: '#080d20',
  surface: '#0c1330',
  surface2: '#111b3f',
  line: '#1c2b5a',
  ink: '#e8f0ff',
  mute: '#8497c9',
  a1: '#22d3ee',
  a2: '#a78bfa',
  a3: '#34d399',
  a4: '#fbbf24',
  a5: '#f472b6',
};

function readActiveTheme(themeId?: string, themeName?: string): ReportTheme {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { ...DEFAULT_REPORT_THEME, id: themeId ?? 'cyan', name: themeName ?? 'Midnight Cyan' };
  }
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const pick = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  const id = themeId ?? root.dataset.theme ?? 'cyan';
  return {
    id,
    name: themeName ?? id,
    bg: pick('--bg', DEFAULT_REPORT_THEME.bg),
    bg2: pick('--bg2', DEFAULT_REPORT_THEME.bg2),
    surface: pick('--panel', DEFAULT_REPORT_THEME.surface),
    surface2: pick('--panel2', DEFAULT_REPORT_THEME.surface2),
    line: pick('--line', DEFAULT_REPORT_THEME.line),
    ink: pick('--ink', DEFAULT_REPORT_THEME.ink),
    mute: pick('--mute', DEFAULT_REPORT_THEME.mute),
    a1: pick('--a1', DEFAULT_REPORT_THEME.a1),
    a2: pick('--a2', DEFAULT_REPORT_THEME.a2),
    a3: pick('--a3', DEFAULT_REPORT_THEME.a3),
    a4: pick('--a4', DEFAULT_REPORT_THEME.a4),
    a5: pick('--a5', DEFAULT_REPORT_THEME.a5),
  };
}

export interface ReportOptions {
  algoId: AlgoId;
  algoName: string;
  mode: CipherMode;
  supportsDecrypt: boolean;
  usesKey: boolean;
  plainInput: string;
  plainBytes: number[];
  keyInput: string;
  keyBytes: number[];
  run: AlgoRun;
  theme?: ReportTheme;
  themeId?: string;
  themeName?: string;
}

export function buildAlgorithmReportHtml(opts: ReportOptions): string {
  const { algoId, algoName, mode, supportsDecrypt, usesKey, plainInput, plainBytes, keyInput, keyBytes, run } = opts;
  const th = opts.theme ?? {
    ...DEFAULT_REPORT_THEME,
    id: opts.themeId ?? DEFAULT_REPORT_THEME.id,
    name: opts.themeName ?? DEFAULT_REPORT_THEME.name,
  };
  const isLight = th.id === 'light';
  const lec = LECTURES[algoId];
  const generatedAt = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  const modeLabel = supportsDecrypt ? (mode === 'decrypt' ? 'Decrypt' : 'Encrypt') : algoId === 'sha1' ? 'Hash' : 'Key Exchange';

  const statusColor = lec.statusTone === 'ok' ? th.a3 : lec.statusTone === 'warn' ? th.a4 : (isLight ? '#e11d48' : '#f43f5e');

  const notesHtml = run.notes.length
    ? `<div class="notes-box">
        <div class="section-mini-title">Runtime Notes</div>
        <ul>${run.notes.map((n) => `<li><span class="lang-en">${esc(noteEn(n) ?? n)}</span><span class="lang-ar ar">${esc(n)}</span></li>`).join('')}</ul>
       </div>`
    : '';

  const conceptsHtml = lec.concepts
    .map(
      (c, i) => `
      <div class="concept-card">
        <div class="concept-title"><span class="badge">${i + 1}</span> ${esc(c.title)}</div>
        <p class="lang-en">${esc(c.en)}</p>
        <p class="lang-ar ar">${esc(c.ar)}</p>
      </div>`,
    )
    .join('');

  const stepsHtml = run.steps
    .map((step, idx) => {
      const phaseLabel = run.phases[step.phase]?.label ?? '';
      const enText = theoryEn(algoId, step) ?? step.theory;
      const arText = step.theory;

      // Capture compact computed micro-trace lines (cap long 256-frame steps cleanly)
      let traceHtml = '';
      if (step.detail && step.frames > 0) {
        const lines: string[] = [];
        if (step.frames <= 16) {
          for (let f = 0; f < step.frames; f++) lines.push(step.detail(f));
        } else {
          for (let f = 0; f < 6; f++) lines.push(`[#${f + 1}] ${step.detail(f)}`);
          lines.push(`… (${step.frames - 10} intermediate frames omitted for readability) …`);
          for (let f = step.frames - 4; f < step.frames; f++) lines.push(`[#${f + 1}] ${step.detail(f)}`);
        }
        traceHtml = `<div class="step-trace"><div class="trace-hdr">Computed Trace (${step.frames} frame${step.frames === 1 ? '' : 's'})</div><pre>${esc(lines.join('\n'))}</pre></div>`;
      }

      const previewHex = step.preview.hex.match(/.{1,2}/g)?.join(' ') ?? step.preview.hex;

      return `
        <article class="step-card">
          <div class="step-head">
            <span class="step-num">Step ${idx + 1} / ${run.steps.length}</span>
            <span class="step-phase">${esc(phaseLabel)}</span>
            ${step.sub ? `<span class="step-sub">${esc(step.sub)}</span>` : ''}
          </div>
          <h3 class="step-title">${esc(step.title)}</h3>
          <div class="bilingual">
            <div class="lang-en col-en">${esc(enText)}</div>
            <div class="lang-ar col-ar ar">${esc(arText)}</div>
          </div>
          ${traceHtml}
          <div class="step-preview">
            <span class="pv-label">${esc(step.preview.label)}:</span>
            <code>${esc(previewHex || '(empty)')}</code>
          </div>
        </article>`;
    })
    .join('');

  const finalHexSpaced = run.result.hex.match(/.{1,2}/g)?.join(' ') ?? run.result.hex;

  return `<!doctype html>
<html lang="en" data-lang="both" data-theme="${esc(th.id)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(algoName)} — Bilingual Study Guide &amp; Report | CryptoTool Suite</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: ${esc(th.bg)};
      --bg2: ${esc(th.bg2)};
      --surface: ${esc(th.surface)};
      --surface2: ${esc(th.surface2)};
      --line: ${esc(th.line)};
      --ink: ${esc(th.ink)};
      --mute: ${esc(th.mute)};
      --a1: ${esc(th.a1)};
      --a2: ${esc(th.a2)};
      --a3: ${esc(th.a3)};
      --a4: ${esc(th.a4)};
      --a5: ${esc(th.a5)};
      --code-bg: ${isLight ? '#f1f5f9' : 'color-mix(in srgb, var(--bg) 78%, #000)'};
      --code-ink: ${isLight ? '#0f172a' : 'color-mix(in srgb, var(--a1) 75%, var(--ink))'};
      --sub-bg: ${isLight ? 'rgba(15,23,42,.035)' : 'rgba(0,0,0,.24)'};
      --btn-pri-ink: ${isLight ? '#ffffff' : '#03101a'};
      --status: ${esc(statusColor)};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background:
        radial-gradient(900px 420px at 85% -5%, color-mix(in srgb, var(--a2) ${isLight ? '12%' : '16%'}, transparent), transparent 60%),
        radial-gradient(800px 420px at 5% 10%, color-mix(in srgb, var(--a1) ${isLight ? '10%' : '14%'}, transparent), transparent 60%),
        linear-gradient(var(--bg), var(--bg2));
      background-attachment: fixed;
      color: var(--ink);
      font-family: 'Inter', 'Cairo', system-ui, sans-serif;
      line-height: 1.65;
      padding-bottom: 60px;
    }
    .ar { font-family: 'Cairo', 'Inter', sans-serif; direction: rtl; text-align: right; line-height: 1.9; }
    code, pre, .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }

    /* Language visibility */
    html[data-lang='en'] .lang-ar { display: none !important; }
    html[data-lang='ar'] .lang-en { display: none !important; }
    html[data-lang='en'] .bilingual,
    html[data-lang='ar'] .bilingual { grid-template-columns: 1fr; }
    html[data-hide-const='1'] #constants { display: none; }
    html[data-hide-steps='1'] #steps { display: none; }

    /* Top sticky toolbar */
    .toolbar {
      position: sticky; top: 0; z-index: 50;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
      padding: 12px 20px;
      background: color-mix(in srgb, var(--surface) 88%, transparent);
      border-bottom: 1px solid var(--line);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
    }
    .tb-brand { font-weight: 800; font-size: 14px; letter-spacing: -.01em; }
    .tb-brand span { color: var(--a1); }
    .tb-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .tb-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 7px 12px; border-radius: 9px; border: 1px solid var(--line);
      background: var(--surface2); color: var(--ink); font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all .2s;
    }
    .tb-btn:hover { border-color: var(--a1); color: var(--a1); }
    .tb-btn.active {
      background: color-mix(in srgb, var(--a1) 18%, transparent);
      border-color: var(--a1); color: var(--a1);
    }
    .tb-btn.pdf {
      background: linear-gradient(135deg, var(--a1), var(--a2));
      color: var(--btn-pri-ink); border-color: transparent; font-weight: 800;
    }
    .tb-btn.pdf:hover { opacity: .92; color: var(--btn-pri-ink); }

    .wrap { max-width: 1060px; margin: 0 auto; padding: 28px 20px; }

    /* Cover header */
    .hero {
      padding: 28px 30px;
      border-radius: 18px;
      background: linear-gradient(145deg, color-mix(in srgb, var(--surface2) 92%, transparent), color-mix(in srgb, var(--surface) 88%, transparent));
      border: 1px solid var(--line);
      box-shadow: inset 0 1px 0 ${isLight ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.10)'}, 0 18px 40px -24px ${isLight ? 'rgba(15,23,42,.18)' : 'rgba(0,0,0,.7)'};
      margin-bottom: 24px;
    }
    .eyebrow {
      font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .16em;
      color: var(--a1); margin-bottom: 6px;
    }
    h1 { margin: 0; font-size: clamp(24px, 3.6vw, 34px); font-weight: 800; letter-spacing: -.02em; }
    .hero-meta { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; color: var(--mute); }
    .pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 3px 10px; border-radius: 999px; border: 1px solid var(--line);
      background: var(--sub-bg); font-size: 11px; font-weight: 600;
    }
    .pill-status { border-color: var(--status); color: var(--status); background: color-mix(in srgb, var(--status) 12%, transparent); }

    .toc { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line); }
    .toc a {
      text-decoration: none; font-size: 12px; font-weight: 600; color: var(--mute);
      padding: 4px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--sub-bg);
    }
    .toc a:hover { color: var(--a1); border-color: var(--a1); }

    section { margin-bottom: 30px; }
    h2.sec-title {
      font-size: 20px; font-weight: 800; margin: 0 0 14px;
      padding-bottom: 8px; border-bottom: 2px solid var(--line);
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    h2.sec-title span.tag { font-size: 11px; color: var(--a2); font-weight: 700; text-transform: uppercase; letter-spacing: .1em; }
    .sub-heading { font-size: 14px; font-weight: 700; color: var(--a4); margin: 18px 0 10px; }

    .bilingual { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .col-en { font-size: 14px; color: var(--ink); }
    .col-ar { font-size: 14.5px; color: var(--ink); }
    @media (max-width: 780px) { .bilingual { grid-template-columns: 1fr; } }

    .panel {
      background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 18px 20px;
    }
    .spec-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; margin-top: 14px; }
    .spec-item { background: var(--sub-bg); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; }
    .spec-k { font-size: 10px; text-transform: uppercase; letter-spacing: .12em; color: var(--mute); font-weight: 700; }
    .spec-v { font-size: 13px; font-weight: 700; color: var(--ink); margin-top: 2px; }

    .concept-card {
      background: var(--surface); border: 1px solid var(--line); border-radius: 14px;
      padding: 15px 18px; margin-bottom: 12px; break-inside: avoid;
    }
    .concept-title { font-size: 14.5px; font-weight: 700; color: var(--a1); display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
    .badge {
      display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 6px;
      background: color-mix(in srgb, var(--a1) 18%, transparent);
      border: 1px solid color-mix(in srgb, var(--a1) 45%, transparent); font-size: 11px; color: var(--a1);
    }
    .concept-card p { margin: 6px 0; font-size: 13.5px; }

    pre.pseudo {
      margin: 0; padding: 16px 18px; border-radius: 12px;
      background: var(--code-bg); border: 1px solid var(--line); color: var(--ink);
      font-size: 12.5px; line-height: 1.65; overflow-x: auto;
    }

    .security-box {
      border: 1px solid color-mix(in srgb, var(--a4) 48%, transparent);
      background: color-mix(in srgb, var(--a4) 9%, transparent);
      border-radius: 14px; padding: 15px 18px; break-inside: avoid;
    }
    .notes-box {
      margin-top: 12px;
      border: 1px solid color-mix(in srgb, var(--a4) 38%, transparent);
      background: color-mix(in srgb, var(--a4) 7%, transparent);
      border-radius: 12px; padding: 12px 16px;
    }
    .notes-box ul { margin: 6px 0 0; padding-left: 18px; font-size: 12.5px; }
    .notes-box li { margin-bottom: 4px; display: flex; flex-direction: column; }
    .section-mini-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .1em; color: var(--a4); }

    /* Live Run */
    .run-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .run-box { background: var(--sub-bg); border: 1px solid var(--line); border-radius: 10px; padding: 12px; }
    .run-val { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--a1); word-break: break-all; margin-top: 4px; }
    .run-val.res { color: var(--a3); font-weight: 700; }

    /* Constants */
    .const-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; }
    .const-card {
      background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px; break-inside: avoid;
    }
    .const-card.full-span { grid-column: 1 / -1; }
    .const-title { font-size: 12.5px; font-weight: 700; color: var(--a2); margin-bottom: 4px; }
    .const-note { font-size: 11.5px; color: var(--mute); margin-bottom: 8px; }
    .tbl-wrap { overflow-x: auto; }
    table.num-tbl { width: 100%; border-collapse: collapse; font-family: 'JetBrains Mono', monospace; font-size: 11px; text-align: center; }
    table.num-tbl th, table.num-tbl td { border: 1px solid color-mix(in srgb, var(--line) 85%, transparent); padding: 4px 5px; }
    table.num-tbl th { background: color-mix(in srgb, var(--a1) 14%, transparent); color: var(--a1); font-weight: 700; }
    table.sbox-tbl { font-size: 9.5px; }
    .formula-list { margin: 8px 0 0; padding-left: 18px; font-size: 13px; }
    .formula-list li { margin-bottom: 6px; }
    .formula-list code { background: color-mix(in srgb, var(--a1) 12%, transparent); color: var(--a1); padding: 1px 6px; border-radius: 5px; font-size: 12px; }

    /* Steps */
    .step-card {
      background: var(--surface); border: 1px solid var(--line); border-radius: 14px;
      padding: 15px 18px; margin-bottom: 12px; break-inside: avoid;
    }
    .step-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 4px; }
    .step-num {
      font-family: 'JetBrains Mono', monospace; font-size: 10.5px; font-weight: 700; color: var(--a1);
      background: color-mix(in srgb, var(--a1) 15%, transparent);
      border: 1px solid color-mix(in srgb, var(--a1) 38%, transparent);
      padding: 2px 8px; border-radius: 6px;
    }
    .step-phase { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--a2); }
    .step-sub { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: var(--mute); }
    .step-title { margin: 4px 0 10px; font-size: 15.5px; font-weight: 800; }
    .step-trace { margin-top: 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--code-bg); padding: 10px 12px; }
    .trace-hdr { font-size: 10px; text-transform: uppercase; letter-spacing: .1em; color: var(--a4); font-weight: 700; margin-bottom: 4px; }
    .step-trace pre { margin: 0; font-size: 11px; color: var(--code-ink); white-space: pre-wrap; word-break: break-word; line-height: 1.55; }
    .step-preview { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--line); font-size: 11.5px; color: var(--mute); word-break: break-all; }
    .step-preview code { color: var(--a3); }
    .pv-label { font-weight: 700; margin-right: 6px; }

    footer { text-align: center; font-size: 11.5px; color: var(--mute); margin-top: 32px; padding-top: 16px; border-top: 1px solid var(--line); }

    /* Print / Save as PDF crisp white academic layout */
    @media print {
      @page { size: A4; margin: 14mm 12mm; }
      body { background: #fff !important; color: #0f172a !important; padding: 0; font-size: 11pt; }
      .toolbar, .toc { display: none !important; }
      .wrap { max-width: none; padding: 0; }
      .hero, .panel, .concept-card, .const-card, .step-card, .security-box, .notes-box {
        background: #fff !important; color: #0f172a !important;
        border: 1px solid #cbd5e1 !important; box-shadow: none !important;
      }
      .run-box, .spec-item, .step-trace, pre.pseudo {
        background: #f8fafc !important; color: #0f172a !important; border: 1px solid #cbd5e1 !important;
      }
      .step-trace pre { color: #0f172a !important; }
      .col-ar, .col-en, .hero-meta, .const-note, .step-sub, .step-preview { color: #1e293b !important; }
      .eyebrow, .concept-title, .step-num, .const-title, .step-phase, .pv-label { color: #0369a1 !important; }
      .run-val, .step-preview code, .formula-list code { color: #0f172a !important; background: #e2e8f0 !important; }
      table.num-tbl th, table.num-tbl td { border-color: #94a3b8 !important; color: #0f172a !important; }
      table.num-tbl th { background: #e0f2fe !important; }
      h2.sec-title { border-bottom-color: #0369a1 !important; page-break-after: avoid; }
      .step-card, .const-card, .concept-card, .security-box { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <header class="toolbar">
    <div class="tb-brand">CryptoTool <span>Suite</span> · Study Guide &amp; Report</div>
    <div class="tb-group">
      <button class="tb-btn active" data-set-lang="both">Both (EN + عربي)</button>
      <button class="tb-btn" data-set-lang="en">English</button>
      <button class="tb-btn" data-set-lang="ar">عربي</button>
      <button class="tb-btn" id="toggle-const">Constants</button>
      <button class="tb-btn" id="toggle-steps">Steps</button>
      <button class="tb-btn" id="btn-html">Download HTML</button>
      <button class="tb-btn pdf" id="btn-pdf">Print / Export PDF</button>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <div class="eyebrow">Interactive Cryptography Lab · Detailed Reference Report</div>
      <h1>${esc(lec.fullName)}</h1>
      <div class="hero-meta">
        <span class="pill">${esc(lec.category)}</span>
        <span class="pill">${esc(lec.standard)}</span>
        <span class="pill">Mode: ${esc(modeLabel)}</span>
        <span class="pill">Theme: ${esc(th.name)}</span>
        <span class="pill pill-status">${esc(lec.status)}</span>
        <span class="pill">Generated: ${esc(generatedAt)}</span>
      </div>
      <nav class="toc">
        <a href="#overview">1. Overview &amp; Specs</a>
        <a href="#concepts">2. Core Concepts</a>
        <a href="#pseudocode">3. Pseudocode</a>
        <a href="#constants">4. Constants &amp; Tables</a>
        <a href="#live-run">5. Current Run Summary</a>
        <a href="#steps">6. Step-by-Step Trace (${run.steps.length})</a>
        <a href="#security">7. Security Analysis</a>
      </nav>
    </section>

    <section id="overview">
      <h2 class="sec-title">1. Overview &amp; Specifications <span class="tag">Executive Summary</span></h2>
      <div class="panel">
        <div class="bilingual">
          <div class="lang-en col-en">${esc(lec.summaryEn)}</div>
          <div class="lang-ar col-ar ar">${esc(lec.summaryAr)}</div>
        </div>
        <div class="spec-grid">
          <div class="spec-item"><div class="spec-k">Block / Field Size</div><div class="spec-v">${esc(lec.blockSize)}</div></div>
          <div class="spec-item"><div class="spec-k">Key Size</div><div class="spec-v">${esc(lec.keySize)}</div></div>
          <div class="spec-item"><div class="spec-k">Rounds</div><div class="spec-v">${esc(lec.rounds)}</div></div>
          <div class="spec-item"><div class="spec-k">Structure</div><div class="spec-v">${esc(lec.structure)}</div></div>
        </div>
      </div>
    </section>

    <section id="concepts">
      <h2 class="sec-title">2. How It Works — Core Concepts <span class="tag">Lecture Notes</span></h2>
      ${conceptsHtml}
    </section>

    <section id="pseudocode">
      <h2 class="sec-title">3. Algorithm Pseudocode <span class="tag">Reference</span></h2>
      <pre class="pseudo">${esc(lec.pseudocode)}</pre>
    </section>

    <section id="constants">
      <h2 class="sec-title">4. Official Constants &amp; Lookup Tables <span class="tag">Exact Source Values</span></h2>
      ${buildConstantsHtml(algoId)}
    </section>

    <section id="live-run">
      <h2 class="sec-title">5. Current Lab Run Summary <span class="tag">${esc(modeLabel)}</span></h2>
      <div class="panel">
        <div class="run-grid">
          <div class="run-box">
            <div class="spec-k">${mode === 'decrypt' ? 'Ciphertext Input' : 'Plaintext / Input'}</div>
            <div class="run-val">${esc(plainInput || '(empty)')}</div>
            <div class="const-note" style="margin:6px 0 0">HEX: ${esc(bytesToHex(plainBytes, ' ') || '—')}</div>
          </div>
          <div class="run-box">
            <div class="spec-k">Key / Parameters</div>
            <div class="run-val">${usesKey ? esc(keyInput || '(empty)') : '— not used —'}</div>
            <div class="const-note" style="margin:6px 0 0">${usesKey ? `HEX: ${esc(bytesToHex(keyBytes, ' ') || '—')}` : 'Keyless algorithm'}</div>
          </div>
          <div class="run-box">
            <div class="spec-k">Final Result (${esc(run.result.label)})</div>
            <div class="run-val res">${esc(finalHexSpaced || '(empty)')}</div>
            ${run.result.text ? `<div class="const-note" style="margin:6px 0 0">ASCII: "${esc(run.result.text)}"</div>` : ''}
          </div>
        </div>
        ${notesHtml}
      </div>
    </section>

    <section id="steps">
      <h2 class="sec-title">6. Complete Step-by-Step Walkthrough <span class="tag">${run.steps.length} Steps</span></h2>
      ${stepsHtml}
    </section>

    <section id="security">
      <h2 class="sec-title">7. Security Analysis &amp; Real-World Guidance <span class="tag">Status: ${esc(lec.status)}</span></h2>
      <div class="security-box">
        <div class="bilingual">
          <div class="lang-en col-en">${esc(lec.securityEn)}</div>
          <div class="lang-ar col-ar ar">${esc(lec.securityAr)}</div>
        </div>
      </div>
    </section>

    <footer>
      Generated by <strong>CryptoTool Suite</strong> · Interactive Cryptography Lab · For educational purposes only.<br />
      Tip: Click <strong>Print / Export PDF</strong> above and choose <em>Save as PDF</em> for a clean A4 report.
    </footer>
  </main>

  <script>
    const root = document.documentElement;
    document.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = btn.getAttribute('data-set-lang');
        root.setAttribute('data-lang', l);
        document.querySelectorAll('[data-set-lang]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
    const tc = document.getElementById('toggle-const');
    tc.addEventListener('click', () => {
      const off = root.getAttribute('data-hide-const') === '1';
      root.setAttribute('data-hide-const', off ? '0' : '1');
      tc.classList.toggle('active', !off);
    });
    const ts = document.getElementById('toggle-steps');
    ts.addEventListener('click', () => {
      const off = root.getAttribute('data-hide-steps') === '1';
      root.setAttribute('data-hide-steps', off ? '0' : '1');
      ts.classList.toggle('active', !off);
    });
    document.getElementById('btn-pdf').addEventListener('click', () => window.print());
    document.getElementById('btn-html').addEventListener('click', () => {
      const blob = new Blob([document.documentElement.outerHTML], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cryptotool-${esc(algoId)}-study-guide.html';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  </script>
</body>
</html>`;
}

/** Generates the standalone guide and opens it in a new browser tab (falls back to HTML download if popups are blocked). */
export function openAlgorithmReport(opts: ReportOptions): void {
  const theme = opts.theme ?? readActiveTheme(opts.themeId, opts.themeName);
  const html = buildAlgorithmReportHtml({ ...opts, theme });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (!win) {
    // Popup blocked: download the standalone HTML file directly
    const a = document.createElement('a');
    a.href = url;
    a.download = `cryptotool-${opts.algoId}-study-guide.html`;
    a.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
