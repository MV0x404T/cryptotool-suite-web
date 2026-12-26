"""Algorithm registry — the only place the GUI / main.py discover algorithms."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

from . import chacha20, des, rc4, rsa, sha1
from .common import Run


@dataclass(frozen=True)
class AlgoInfo:
    id: str
    name: str
    kind: str
    uses_key: bool
    default_key: str
    key_hint: str
    run: Callable[[bytes, bytes, str], Run]     # (plaintext, key_bytes, key_text) -> Run


ALGORITHMS = {
    "des": AlgoInfo("des", "DES", "Block cipher 64-bit", True, "SECRETK!", "8 bytes",
                    lambda p, k, kt: des.run(p, k)),
    "sha1": AlgoInfo("sha1", "SHA-1", "Hash 160-bit", False, "", "(no key)",
                     lambda p, k, kt: sha1.run(p)),
    "rsa": AlgoInfo("rsa", "RSA", "Asymmetric", True, "61,53", "primes p,q or seed",
                    lambda p, k, kt: rsa.run(p, kt)),
    "rc4": AlgoInfo("rc4", "RC4", "Stream cipher", True, "Key", "1-256 bytes",
                    lambda p, k, kt: rc4.run(p, k)),
    "chacha20": AlgoInfo("chacha20", "ChaCha20", "Stream cipher", True, "chacha-secret-key", "32 bytes",
                         lambda p, k, kt: chacha20.run(p, k, kt)),
}

__all__ = ["ALGORITHMS", "AlgoInfo", "Run", "des", "sha1", "rsa", "rc4", "chacha20"]
