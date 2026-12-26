"""RC4 — pure algorithm logic (KSA + PRGA) with a state snapshot for every iteration."""
from __future__ import annotations

from .common import Run, Step, bits_to_str, bytes_to_bits, preview_bytes

PHASES = ["Overview", "KSA - Key Scheduling", "PRGA - Keystream & XOR", "Final Ciphertext"]


def encrypt(key: bytes, data: bytes) -> bytes:
    """Fast path."""
    key = key or b"\x00"
    S, j = list(range(256)), 0
    for i in range(256):
        j = (j + S[i] + key[i % len(key)]) & 255
        S[i], S[j] = S[j], S[i]
    out, i, j = bytearray(), 0, 0
    for b in data:
        i = (i + 1) & 255
        j = (j + S[i]) & 255
        S[i], S[j] = S[j], S[i]
        out.append(b ^ S[(S[i] + S[j]) & 255])
    return bytes(out)


def run(plain: bytes, key: bytes) -> Run:
    notes = []
    key = bytes(key[:256]) or b"\x00"
    plain = bytes(plain[:24])
    steps: list[Step] = []
    S = list(range(256))
    steps.append(Step(0, "Overview", "KSA scrambles S with the key; PRGA emits one keystream byte per plaintext byte.",
                      {"kind": "overview", "flow": ["Key", "S=0..255", "KSA", "PRGA", "XOR", "Ciphertext"],
                       "info": {"key": key.hex(), "plaintext": plain.hex()}}, 1, preview_bytes("Plaintext", plain)))
    steps.append(Step(1, "KSA - init", "S[i] = i for i = 0..255; the key bytes are repeated cyclically.",
                      {"kind": "ksa-init", "key": list(key)}, 1, preview_bytes("S[0..15]", bytes(S[:16]))))
    its, snaps, j = [], [], 0
    for i in range(256):
        ki = key[i % len(key)]
        j_prev = j
        j = (j + S[i] + ki) & 255
        its.append({"i": i, "j": j, "j_prev": j_prev, "si": S[i], "sj": S[j], "ki": ki})
        S[i], S[j] = S[j], S[i]
        snaps.append(S[:])
    steps.append(Step(1, "KSA - scramble", "j = (j + S[i] + K[i mod len]) mod 256; swap(S[i], S[j]).",
                      {"kind": "ksa", "key": list(key), "iterations": its, "snapshots": snaps, "initial": list(range(256))},
                      256, preview_bytes("S[0..15]", bytes(S[:16]))))
    rows, psnaps, cipher, i, j = [], [], bytearray(), 0, 0
    for b in plain:
        i = (i + 1) & 255
        j = (j + S[i]) & 255
        si, sj = S[i], S[j]
        S[i], S[j] = S[j], S[i]
        t = (S[i] + S[j]) & 255
        k = S[t]
        rows.append({"i": i, "j": j, "t": t, "k": k, "si": si, "sj": sj, "p": b, "c": b ^ k})
        psnaps.append(S[:])
        cipher.append(b ^ k)
    if plain:
        steps.append(Step(2, "PRGA - keystream XOR plaintext", "K = S[(S[i]+S[j]) mod 256];  C = P xor K.",
                          {"kind": "prga", "rows": rows, "snapshots": psnaps, "plain": list(plain)},
                          len(plain), preview_bytes("Ciphertext so far", bytes(cipher))))
    ct = bytes(cipher)
    steps.append(Step(3, "Final Ciphertext", "Decryption is the same operation with the same key.",
                      {"kind": "final", "hex": ct.hex(), "keystream": [r["k"] for r in rows]}, 1,
                      preview_bytes("Ciphertext", ct)))
    return Run("rc4", PHASES, steps, {"label": "Ciphertext", "hex": ct.hex(), "bin": bits_to_str(bytes_to_bits(ct))}, notes)
