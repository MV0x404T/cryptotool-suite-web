"""DES — pure algorithm logic. Returns detailed steps; contains no GUI code."""
from __future__ import annotations

from .common import (Run, Step, bits_to_bytes, bits_to_hex, bits_to_str, bytes_to_bits, pad_bytes, permute,
                     preview_bits, xor_bits)
from ._des_tables import E, FP, IP, P, PC1, PC2, SBOX, SHIFTS

PHASES = ["Overview", "PC-1", "Left Shifts (K1-K16)", "PC-2", "Initial Permutation (IP)",
          "Feistel Rounds", "Final Swap", "Inverse IP (IP^-1)", "Final Ciphertext"]


def _rotl(a, n):
    return a[n:] + a[:n]


def key_schedule(key_bits):
    cd0 = permute(key_bits, PC1)
    C, D, K = [cd0[:28]], [cd0[28:]], [None]
    for r in range(1, 17):
        C.append(_rotl(C[-1], SHIFTS[r - 1]))
        D.append(_rotl(D[-1], SHIFTS[r - 1]))
        K.append(permute(C[r] + D[r], PC2))
    return cd0, C, D, K


def sbox_lookup(group, i):
    row = group[0] * 2 + group[5]
    col = group[1] * 8 + group[2] * 4 + group[3] * 2 + group[4]
    val = SBOX[i][row * 16 + col]
    return row, col, val, [(val >> 3) & 1, (val >> 2) & 1, (val >> 1) & 1, val & 1]


def encrypt_block(plain: bytes, key: bytes) -> bytes:
    """Fast path without step recording."""
    _, _, _, K = key_schedule(bytes_to_bits(pad_bytes(key, 8)))
    ip = permute(bytes_to_bits(pad_bytes(plain, 8)), IP)
    L, R = ip[:32], ip[32:]
    for r in range(1, 17):
        x = xor_bits(permute(R, E), K[r])
        s = [b for i in range(8) for b in sbox_lookup(x[6 * i:6 * i + 6], i)[3]]
        L, R = R, xor_bits(L, permute(s, P))
    return bits_to_bytes(permute(R + L, FP))


def run(plain: bytes, key: bytes) -> Run:
    notes = []
    if len(plain) != 8:
        notes.append("DES encrypts one 64-bit block: input trimmed / zero-padded to 8 bytes.")
    if len(key) != 8:
        notes.append("DES key must be 8 bytes: trimmed / zero-padded.")
    p, k = pad_bytes(plain, 8), pad_bytes(key, 8)
    pb, kb = bytes_to_bits(p), bytes_to_bits(k)
    cd0, C, D, K = key_schedule(kb)
    steps: list[Step] = []

    def add(phase, title, theory, view, frames=1, prev=None):
        steps.append(Step(phase, title, theory, view, frames, prev or {}))

    def perm(phase, title, theory, inp, table, label, in_label, out_label, **extra):
        out = permute(inp, table)
        view = {"kind": "perm", "input": inp, "table": table, "output": out, "in_label": in_label,
                "out_label": out_label, "pairs": [(j, t - 1) for j, t in enumerate(table)], **extra}
        add(phase, title, theory, view, len(out), preview_bits(label, out))
        return out

    add(0, "Overview", "DES: block cipher, 64-bit block, 56-bit effective key, 16 Feistel rounds.",
        {"kind": "overview", "flow": ["Key", "PC-1", "Shifts", "PC-2", "K1..K16", "|", "Plaintext", "IP",
                                      "16 Rounds", "Swap", "IP^-1", "Ciphertext"],
         "info": {"plaintext": p.hex(), "key": k.hex()}}, 1, preview_bits("Plaintext", pb))

    perm(1, "PC-1", "Drop the 8 parity bits and permute the 56 remaining key bits.", kb, PC1, "PC-1(K)",
         "Key (64)", "PC-1 output (56)")
    add(2, "Split C0 / D0", "Split the 56 bits into two 28-bit halves.",
        {"kind": "split", "bits": cd0, "a": C[0], "b": D[0], "a_label": "C0", "b_label": "D0"}, 1,
        preview_bits("C0|D0", cd0))
    for r in range(1, 17):
        add(2, f"Left shift K{r}", f"Rotate C and D left by {SHIFTS[r - 1]} bit(s).",
            {"kind": "shift", "round": r, "shift": SHIFTS[r - 1], "C_prev": C[r - 1], "D_prev": D[r - 1],
             "C": C[r], "D": D[r]}, 1, preview_bits(f"C{r}|D{r}", C[r] + D[r]))
    for r in range(1, 17):
        perm(3, f"PC-2 -> K{r}", "Select 48 of the 56 bits to form the round key.", C[r] + D[r], PC2,
             f"K{r}", f"C{r}D{r} (56)", f"K{r} (48)", burst=r > 1)

    ip = perm(4, "Initial Permutation", "Reorder the plaintext bits with the IP table.", pb, IP, "IP(P)",
              "Plaintext (64)", "IP output (64)")
    L, R = [ip[:32]], [ip[32:]]
    add(4, "Split L0 / R0", "L0 = first 32 bits, R0 = last 32 bits.",
        {"kind": "split", "bits": ip, "a": L[0], "b": R[0], "a_label": "L0", "b_label": "R0"}, 1,
        preview_bits("L0|R0", ip))

    for r in range(1, 17):
        Rp, Lp = R[r - 1], L[r - 1]
        er = permute(Rp, E)
        x = xor_bits(er, K[r])
        groups = []
        for i in range(8):
            g = x[6 * i:6 * i + 6]
            row, col, val, out = sbox_lookup(g, i)
            groups.append({"sbox": i + 1, "bits": g, "row": row, "col": col, "val": val, "out": out})
        s = [b for g in groups for b in g["out"]]
        pout = permute(s, P)
        rn = xor_bits(Lp, pout)
        L.append(Rp)
        R.append(rn)
        add(5, f"Round {r}: Expansion E", "Expand R from 32 to 48 bits (edge bits duplicated).",
            {"kind": "expand", "round": r, "input": Rp, "output": er}, 1, preview_bits(f"E(R{r - 1})", er))
        add(5, f"Round {r}: XOR with K{r}", "XOR the expanded half with the round key.",
            {"kind": "xor", "a": er, "b": K[r], "r": x, "group": 6}, 1, preview_bits("E(R)^K", x))
        add(5, f"Round {r}: S-Boxes", "Each 6-bit group -> row (outer bits) / column (inner bits) -> 4 bits.",
            {"kind": "sbox", "round": r, "input": x, "groups": groups}, 8, preview_bits("S-box output", s))
        add(5, f"Round {r}: Permutation P", "Permute the 32 S-box output bits.",
            {"kind": "perm", "input": s, "table": P, "output": pout, "in_label": "S out", "out_label": "P(S)",
             "pairs": [(j, t - 1) for j, t in enumerate(P)], "burst": r > 1}, 32 if r == 1 else 1,
            preview_bits("f(R,K)", pout))
        add(5, f"Round {r}: L xor f -> R{r}", "R(n) = L(n-1) xor f(R(n-1), K(n));  L(n) = R(n-1).",
            {"kind": "xor", "a": Lp, "b": pout, "r": rn, "group": 4}, 1, preview_bits(f"L{r}|R{r}", Rp + rn))

    pre = R[16] + L[16]
    add(6, "Final Swap", "Swap the halves: the output block is R16 || L16.",
        {"kind": "swap", "L": L[16], "R": R[16]}, 1, preview_bits("R16|L16", pre))
    ct = perm(7, "Inverse IP", "Apply IP^-1 to obtain the ciphertext.", pre, FP, "Ciphertext",
              "R16|L16 (64)", "Ciphertext (64)", final=True)
    cb = bits_to_bytes(ct)
    add(8, "Final Ciphertext", "Encryption complete.", {"kind": "final", "hex": cb.hex(), "bin": bits_to_str(ct)},
        1, preview_bits("Ciphertext", ct))
    return Run("des", PHASES, steps, {"label": "Ciphertext", "hex": cb.hex(), "bin": bits_to_str(ct)}, notes)
