"""RSA (textbook, one byte per block) — pure algorithm logic."""
from __future__ import annotations

import math
import re
from .common import Run, Step, bits_to_str, bytes_to_bits

PHASES = ["Overview", "Key Generation", "Encryption M^e mod n", "Decryption Check", "Final Ciphertext"]


def is_prime(n: int) -> bool:
    if n < 2:
        return False
    small = (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37)
    for p in small:
        if n == p:
            return True
        if n % p == 0:
            return False
    d, s = n - 1, 0
    while d % 2 == 0:
        d //= 2
        s += 1
    for a in small:
        x = pow(a, d, n)
        if x in (1, n - 1):
            continue
        for _ in range(s - 1):
            x = x * x % n
            if x == n - 1:
                break
        else:
            return False
    return True


_SEED_PRIMES = [n for n in range(101, 1000) if is_prime(n)]


def _fnv(text: str) -> int:
    h = 2166136261
    for ch in text:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return h


def derive_primes(key_text: str):
    nums = [int(x) for x in re.split(r"[^0-9]+", key_text) if x and len(x) <= 18]
    if len(nums) >= 2 and nums[0] != nums[1] and is_prime(nums[0]) and is_prime(nums[1]) and nums[0] * nums[1] > 255:
        return nums[0], nums[1], False
    h = _fnv(key_text)
    p = _SEED_PRIMES[h % len(_SEED_PRIMES)]
    q = _SEED_PRIMES[(((h * 2654435761) & 0xFFFFFFFF) >> 7) % len(_SEED_PRIMES)]
    if q == p:
        q = _SEED_PRIMES[(_SEED_PRIMES.index(p) + 17) % len(_SEED_PRIMES)]
    return p, q, True


def make_keys(p: int, q: int):
    n, phi = p * q, (p - 1) * (q - 1)
    tries, e = [], 0
    for c in (65537, 257, 17, 5, 3):
        ok = c < phi and math.gcd(c, phi) == 1
        tries.append({"e": c, "gcd": math.gcd(c, phi) if c < phi else None, "ok": ok})
        if ok:
            e = c
            break
    if not e:
        e = 7
        while math.gcd(e, phi) != 1:
            e += 2
    r0, r1, t0, t1 = phi, e, 0, 1
    rows = [{"q": None, "r": r0, "t": 0}, {"q": None, "r": r1, "t": 1}]
    while r1:
        qq = r0 // r1
        r0, r1 = r1, r0 - qq * r1
        t0, t1 = t1, t0 - qq * t1
        rows.append({"q": qq, "r": r1, "t": t1})
    return {"p": p, "q": q, "n": n, "phi": phi, "e": e, "d": t0 % phi}, tries, rows


def mod_trace(m: int, e: int, n: int):
    r, k, trace = 1, 0, []
    for bit in bin(e)[2:]:
        sq = r * r % n
        k *= 2
        res, mul = sq, None
        if bit == "1":
            res = mul = sq * m % n
            k += 1
        trace.append({"bit": bit, "square": sq, "multiply": mul, "k": k, "result": res})
        r = res
    return trace, r


def encrypt_bytes(plain: bytes, key_text: str) -> bytes:
    p, q, _ = derive_primes(key_text)
    keys, _, _ = make_keys(p, q)
    w = (keys["n"].bit_length() + 7) // 8
    return b"".join(pow(b, keys["e"], keys["n"]).to_bytes(w, "big") for b in plain)


def run(plain: bytes, key_text: str) -> Run:
    notes = []
    plain = bytes(plain[:8]) or b"\x00"
    p, q, seeded = derive_primes(key_text)
    if seeded:
        notes.append("Key field is not a valid 'p,q' prime pair: p and q were derived from it as a seed.")
    keys, tries, rows = make_keys(p, q)
    n, e, d, phi = keys["n"], keys["e"], keys["d"], keys["phi"]
    w = ((n.bit_length() + 7) // 8) * 2
    steps: list[Step] = []
    pv = lambda label, hx: {"label": label, "hex": hx, "bin": "".join(format(int(c, 16), "04b") for c in hx)}
    steps.append(Step(0, "Overview", "RSA: public key (e, n) encrypts, private key (d, n) decrypts.",
                      {"kind": "overview", "flow": ["p,q", "n=p*q", "e,d", "C=M^e mod n", "Ciphertext"],
                       "info": {"plaintext": plain.hex(), "key": key_text}}, 1, pv("Plaintext", plain.hex())))
    steps.append(Step(1, "Choose primes p, q", f"p = {p}, q = {q} (both prime).",
                      {"kind": "primes", "p": p, "q": q, "seeded": seeded}, 1, pv("p|q", f"{p:x}{q:x}")))
    steps.append(Step(1, "Compute n and phi(n)", f"n = {p}*{q} = {n};  phi = {p - 1}*{q - 1} = {phi}.",
                      {"kind": "merge", "p": p, "q": q, "n": n, "phi": phi}, 2, pv("n", f"{n:x}")))
    steps.append(Step(1, "Choose e", f"gcd(e, phi) = 1  ->  e = {e}.", {"kind": "e", "phi": phi, "tries": tries, "e": e},
                      len(tries), pv("e", f"{e:x}")))
    steps.append(Step(1, "Compute d", f"d = e^-1 mod phi = {d} (extended Euclid).",
                      {"kind": "d", "e": e, "phi": phi, "rows": rows, "d": d}, len(rows) + 1, pv("d", f"{d:x}")))
    steps.append(Step(1, "Keys", f"Public (e,n) = ({e},{n});  private (d,n) = ({d},{n}).",
                      {"kind": "keys", "e": e, "d": d, "n": n}, 1, pv("n", f"{n:x}")))
    cs = []
    for i, m in enumerate(plain):
        trace, c = mod_trace(m, e, n)
        cs.append(c)
        steps.append(Step(2, f"Encrypt byte {i + 1}/{len(plain)}", f"C = {m}^{e} mod {n} = {c} (square & multiply).",
                          {"kind": "enc", "index": i, "m": m, "e": e, "n": n, "c": c, "ebits": bin(e)[2:],
                           "trace": trace}, len(trace), pv("Ciphertext so far", "".join(f"{x:0{w}x}" for x in cs))))
    rows_d = [{"c": c, "m": pow(c, d, n)} for c in cs]
    steps.append(Step(3, "Decrypt & verify", f"M = C^d mod n; match: {[r['m'] for r in rows_d] == list(plain)}.",
                      {"kind": "dec", "n": n, "d": d, "rows": rows_d}, len(rows_d), pv("Ciphertext", "".join(f"{x:0{w}x}" for x in cs))))
    hx = "".join(f"{x:0{w}x}" for x in cs)
    steps.append(Step(4, "Final Ciphertext", "Blocks (decimal): " + ", ".join(map(str, cs)),
                      {"kind": "final", "hex": hx, "blocks": cs}, 1, pv("Ciphertext", hx)))
    return Run("rsa", PHASES, steps, {"label": "Ciphertext", "hex": hx, "bin": bits_to_str(bytes_to_bits(bytes.fromhex(hx)))}, notes)
