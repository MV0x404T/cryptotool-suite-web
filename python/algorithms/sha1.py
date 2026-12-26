"""SHA-1 — pure algorithm logic with per-step data (single 512-bit block)."""
from __future__ import annotations

from .common import Run, Step, bits_to_str, bytes_to_bits, preview_bytes, rotl32

PHASES = ["Overview", "Padding", "Message Schedule", "Rounds 0-19 (Ch)", "Rounds 20-39 (Parity)",
          "Rounds 40-59 (Maj)", "Rounds 60-79 (Parity)", "Final Digest"]
H_INIT = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]
K = [0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xCA62C1D6]
M32 = 0xFFFFFFFF


def f_func(t, b, c, d):
    if t < 20:
        return (b & c) | (~b & M32 & d)
    if t < 40 or t >= 60:
        return b ^ c ^ d
    return (b & c) | (b & d) | (c & d)


def pad_message(msg: bytes) -> bytes:
    out = bytearray(msg) + b"\x80"
    while len(out) % 64 != 56:
        out.append(0)
    return bytes(out) + (len(msg) * 8).to_bytes(8, "big")


def schedule(block: bytes):
    W = [int.from_bytes(block[i * 4:i * 4 + 4], "big") for i in range(16)]
    for t in range(16, 80):
        W.append(rotl32(W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16], 1))
    return W


def digest(msg: bytes) -> bytes:
    """Fast general SHA-1 (any length)."""
    p, H = pad_message(msg), H_INIT[:]
    for o in range(0, len(p), 64):
        W = schedule(p[o:o + 64])
        a, b, c, d, e = H
        for t in range(80):
            tmp = (rotl32(a, 5) + f_func(t, b, c, d) + e + K[t // 20] + W[t]) & M32
            a, b, c, d, e = tmp, a, rotl32(b, 30), c, d
        H = [(x + y) & M32 for x, y in zip(H, (a, b, c, d, e))]
    return b"".join(h.to_bytes(4, "big") for h in H)


def _pv(label, words):
    return preview_bytes(label, b"".join(w.to_bytes(4, "big") for w in words))


def run(plain: bytes) -> Run:
    notes = ["SHA-1 is a keyless hash function."]
    msg = bytes(plain[:55])
    if len(plain) > 55:
        notes.append("Message trimmed to 55 bytes so that it fits one 512-bit block.")
    padded = pad_message(msg)
    W = schedule(padded)
    steps: list[Step] = []
    steps.append(Step(0, "Overview", "Pad -> 16 words -> 80-word schedule -> 80 rounds on A..E -> add to H.",
                      {"kind": "overview", "flow": ["Message", "Padding", "W0..W15", "W16..W79", "80 rounds",
                                                    "H + ABCDE", "Digest"], "info": {"message": msg.hex()}},
                      1, _pv("H0..H4 (initial)", H_INIT)))
    steps.append(Step(1, "Padding", "Append bit 1, zeros up to 448 mod 512, then the 64-bit message length.",
                      {"kind": "padding", "msg": list(msg), "padded": list(padded), "bit_len": len(msg) * 8,
                       "segments": ["message", "0x80", "zeros", "length"]},
                      4, preview_bytes("Padded block", padded)))
    steps.append(Step(2, "Parse W0..W15", "Split the block into sixteen 32-bit big-endian words.",
                      {"kind": "words", "W": W[:16]}, 1, _pv("W0..W15", W[:16])))
    steps.append(Step(2, "Schedule W16..W79", "Wt = ROTL1(W[t-3] ^ W[t-8] ^ W[t-14] ^ W[t-16]).",
                      {"kind": "schedule", "W": W,
                       "sources": [[t - 3, t - 8, t - 14, t - 16] for t in range(16, 80)]},
                      64, _pv("W0..W15", W[:16])))
    a, b, c, d, e = H_INIT
    for t in range(80):
        st, f = t // 20, f_func(t, b, c, d)
        rot5, rot30 = rotl32(a, 5), rotl32(b, 30)
        tmp = (rot5 + f + e + K[st] + W[t]) & M32
        before, after = [a, b, c, d, e], [tmp, a, rot30, c, d]
        a, b, c, d, e = after
        steps.append(Step(3 + st, f"Round {t}", "TEMP = ROTL5(A)+f+E+K+W[t]; A=TEMP, B=A, C=ROTL30(B), D=C, E=D.",
                          {"kind": "round", "t": t, "k": K[st], "w": W[t], "f": f, "rot5": rot5, "rot30": rot30,
                           "temp": tmp, "before": before, "after": after}, 3, _pv(f"ABCDE after round {t}", after)))
    H = [(h + x) & M32 for h, x in zip(H_INIT, (a, b, c, d, e))]
    steps.append(Step(7, "Add to initial state", "H[i] = H[i] + register[i]  (mod 2^32).",
                      {"kind": "add", "H0": H_INIT, "regs": [a, b, c, d, e], "H": H}, 5, _pv("Digest", H)))
    dg = b"".join(h.to_bytes(4, "big") for h in H)
    steps.append(Step(7, "Final Digest", "The 160-bit SHA-1 digest.",
                      {"kind": "final", "hex": dg.hex(), "bin": bits_to_str(bytes_to_bits(dg))}, 1,
                      preview_bytes("SHA-1 digest", dg)))
    return Run("sha1", PHASES, steps, {"label": "Digest", "hex": dg.hex(), "bin": bits_to_str(bytes_to_bits(dg))}, notes)
