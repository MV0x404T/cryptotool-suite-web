"""Shared data contracts + bit helpers.

Every algorithm returns a ``Run``: an ordered list of ``Step`` objects. A step carries all the
data the GUI needs to animate one logical operation (``frames`` = number of micro-frames that the
"Next Step" button walks through, e.g. one bit per frame for permutations).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List, Sequence


@dataclass
class Step:
    phase: int                      # index into Run.phases
    title: str
    theory: str                     # short explanation (Arabic)
    view: Dict[str, Any]            # visual payload; view["kind"] selects the renderer
    frames: int = 1
    preview: Dict[str, str] = field(default_factory=dict)   # {"label", "hex", "bin"}


@dataclass
class Run:
    algo: str
    phases: List[str]
    steps: List[Step]
    result: Dict[str, str]          # {"label", "hex", "bin"}
    notes: List[str] = field(default_factory=list)


# ------------------------------------------------------------------ bit helpers
def bytes_to_bits(data: Sequence[int]) -> List[int]:
    return [(b >> k) & 1 for b in data for k in range(7, -1, -1)]


def bits_to_bytes(bits: Sequence[int]) -> bytes:
    out = bytearray()
    for i in range(0, len(bits), 8):
        v = 0
        for k in range(8):
            v = (v << 1) | (bits[i + k] if i + k < len(bits) else 0)
        out.append(v)
    return bytes(out)


def bits_to_str(bits: Sequence[int]) -> str:
    return "".join(map(str, bits))


def bits_to_hex(bits: Sequence[int]) -> str:
    s = ""
    for i in range(0, len(bits), 4):
        v = 0
        for k in range(4):
            v = (v << 1) | (bits[i + k] if i + k < len(bits) else 0)
        s += format(v, "x")
    return s


def permute(bits: Sequence[int], table: Sequence[int]) -> List[int]:
    return [bits[t - 1] for t in table]


def xor_bits(a: Sequence[int], b: Sequence[int]) -> List[int]:
    return [x ^ y for x, y in zip(a, b)]


def words_to_bits(words: Sequence[int]) -> List[int]:
    return [(w >> k) & 1 for w in words for k in range(31, -1, -1)]


def rotl32(x: int, n: int) -> int:
    return ((x << n) | (x >> (32 - n))) & 0xFFFFFFFF


def pad_bytes(data: bytes, n: int) -> bytes:
    return (bytes(data[:n]) + b"\x00" * n)[:n]


def preview_bits(label: str, bits: Sequence[int]) -> Dict[str, str]:
    return {"label": label, "hex": bits_to_hex(bits), "bin": bits_to_str(bits)}


def preview_bytes(label: str, data: bytes) -> Dict[str, str]:
    return {"label": label, "hex": data.hex(), "bin": bits_to_str(bytes_to_bits(data))}
