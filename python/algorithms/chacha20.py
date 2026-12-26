"""ChaCha20 — pure algorithm logic (RFC 8439 layout)."""
from __future__ import annotations

import struct
from .common import Run, Step, bits_to_str, bytes_to_bits, pad_bytes, preview_bytes, rotl32, words_to_bits

PHASES = ["Overview", "Setup 4x4 State", "20 ARX Rounds", "Add Original State", "Serialize Keystream",
          "XOR with Plaintext", "Final Ciphertext"]
CONSTANTS = [0x61707865, 0x3320646E, 0x79622D32, 0x6B206574]
M32 = 0xFFFFFFFF
COLS = [(0, 4, 8, 12), (1, 5, 9, 13), (2, 6, 10, 14), (3, 7, 11, 15)]
DIAG = [(0, 5, 10, 15), (1, 6, 11, 12), (2, 7, 8, 13), (3, 4, 9, 14)]
# (operation, target, source-or-amount) ; 0..3 = a,b,c,d
QR_SPEC = [
    [("add", 0, 1), ("xor", 3, 0), ("rot", 3, 16)],
    [("add", 2, 3), ("xor", 1, 2), ("rot", 1, 12)],
    [("add", 0, 1), ("xor", 3, 0), ("rot", 3, 8)],
    [("add", 2, 3), ("xor", 1, 2), ("rot", 1, 7)],
]


def derive_nonce(key_text: str) -> bytes:
    h = 2166136261
    for ch in key_text:
        h = ((h ^ ord(ch)) * 16777619) & M32
    x, out = h or 0x9E3779B9, bytearray()
    for _ in range(12):
        x ^= (x << 13) & M32
        x ^= x >> 17
        x ^= (x << 5) & M32
        out.append(x & 255)
    return bytes(out)


def initial_state(key32: bytes, counter: int, nonce12: bytes):
    return CONSTANTS + list(struct.unpack("<8I", key32)) + [counter] + list(struct.unpack("<3I", nonce12))


def quarter_round(s, idx):
    lines = []
    for spec in QR_SPEC:
        ops = []
        for kind, t, o in spec:
            before = s[idx[t]]
            if kind == "add":
                after, operand = (before + s[idx[o]]) & M32, s[idx[o]]
            elif kind == "xor":
                after, operand = before ^ s[idx[o]], s[idx[o]]
            else:
                after, operand = rotl32(before, o), o
            s[idx[t]] = after
            ops.append({"op": kind, "target": "abcd"[t], "operand": operand, "before": before, "after": after})
        lines.append({"ops": ops, "state": s[:]})
    return lines


def block(key32: bytes, counter: int, nonce12: bytes) -> bytes:
    """Fast path: one 64-byte keystream block."""
    init = initial_state(key32, counter, nonce12)
    s = init[:]
    for r in range(20):
        for idx in (COLS if r % 2 == 0 else DIAG):
            quarter_round(s, idx)
    return struct.pack("<16I", *[(a + b) & M32 for a, b in zip(s, init)])


def run(plain: bytes, key: bytes, key_text: str = "") -> Run:
    notes = ["Nonce is derived from the key text; block counter = 1."]
    plain = bytes(plain[:64])
    key32, nonce = pad_bytes(key, 32), derive_nonce(key_text)
    init = initial_state(key32, 1, nonce)
    steps: list[Step] = []
    pw = lambda label, words: {"label": label, "hex": struct.pack(">16I", *words).hex(), "bin": bits_to_str(words_to_bits(words))}
    steps.append(Step(0, "Overview", "ARX cipher: Add, Rotate, XOR over a 4x4 matrix of 32-bit words.",
                      {"kind": "overview", "flow": ["Constants", "Key", "Counter|Nonce", "4x4 State", "20 rounds",
                                                    "+ Initial", "Keystream", "XOR"],
                       "info": {"key": key32.hex(), "nonce": nonce.hex(), "counter": 1}}, 1, pw("Initial state", init)))
    steps.append(Step(1, "Setup state", "constants | key | counter | nonce.",
                      {"kind": "state", "words": init,
                       "groups": ["const"] * 4 + ["key"] * 8 + ["counter"] + ["nonce"] * 3}, 4, pw("Initial state", init)))
    s = init[:]
    for r in range(1, 21):
        rtype, idxs = ("column", COLS) if r % 2 else ("diagonal", DIAG)
        for qi, idx in enumerate(idxs):
            before = s[:]
            lines = quarter_round(s, idx)
            steps.append(Step(2, f"Round {r} {rtype} QR{qi + 1}", "a+=b; d^=a; d<<<=16; c+=d; b^=c; b<<<=12; a+=b; d^=a; d<<<=8; c+=d; b^=c; b<<<=7.",
                              {"kind": "qr", "round": r, "type": rtype, "qr": qi, "idx": list(idx), "before": before,
                               "lines": lines}, 4, pw(f"State after R{r} QR{qi + 1}", s)))
    out = [(a + b) & M32 for a, b in zip(s, init)]
    steps.append(Step(3, "Add original state", "out[i] = work[i] + initial[i]  (mod 2^32).",
                      {"kind": "add", "work": s, "init": init, "out": out}, 1, pw("State + initial", out)))
    ks = struct.pack("<16I", *out)
    steps.append(Step(4, "Serialize", "16 words -> 64 bytes, little-endian.", {"kind": "serialize", "out": out, "bytes": list(ks)},
                      1, preview_bytes("Keystream", ks)))
    ct = bytes(p ^ k for p, k in zip(plain, ks))
    if plain:
        steps.append(Step(5, "XOR with plaintext", "C[i] = P[i] xor KS[i].",
                          {"kind": "xor-bytes", "plain": list(plain), "ks": list(ks[:len(plain)]), "cipher": list(ct)},
                          len(plain), preview_bytes("Ciphertext so far", ct)))
    steps.append(Step(6, "Final Ciphertext", "ChaCha20 complete.", {"kind": "final", "hex": ct.hex()}, 1,
                      preview_bytes("Ciphertext", ct)))
    return Run("chacha20", PHASES, steps, {"label": "Ciphertext", "hex": ct.hex(), "bin": bits_to_str(bytes_to_bits(ct))}, notes)
