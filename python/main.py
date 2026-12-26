#!/usr/bin/env python3
"""CryptoTool Suite — entry point.  Wires algorithms/ (pure logic) to gui/ (tkinter).

    python main.py                         # open the GUI (DES by default)
    python main.py rsa --plaintext Hi --key 61,53
    python main.py des --cli --steps       # headless: print the result and the list of steps
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from algorithms import ALGORITHMS                       # noqa: E402


def to_bytes(text: str, mode: str) -> bytes:
    if mode == "hex":
        c = "".join(ch for ch in text if ch in "0123456789abcdefABCDEF")
        return bytes.fromhex(c + "0" * (len(c) % 2))
    return text.encode("utf-8")


def run_cli(args) -> int:
    info = ALGORITHMS[args.algo]
    key_text = args.key if args.key is not None else info.default_key
    pt = to_bytes(args.plaintext, "hex" if args.hex_plaintext else "text")
    key = to_bytes(key_text, "hex" if args.hex_key and args.algo != "rsa" else "text")
    run = info.run(pt, key, key_text)
    print(f"{info.name}  ·  {len(run.steps)} steps  ·  phases: {', '.join(run.phases)}")
    for n in run.notes:
        print("  note:", n)
    if args.steps:
        for i, s in enumerate(run.steps):
            print(f"  [{i:3d}] ({run.phases[s.phase]}) {s.title}  — {s.frames} frame(s)")
    print(f"{run.result['label']} (hex): {run.result['hex']}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="CryptoTool Suite — interactive cryptography lab")
    ap.add_argument("algo", nargs="?", default="des", choices=list(ALGORITHMS))
    ap.add_argument("--plaintext", default="Hello123")
    ap.add_argument("--key", default=None)
    ap.add_argument("--hex-plaintext", action="store_true")
    ap.add_argument("--hex-key", action="store_true")
    ap.add_argument("--cli", action="store_true", help="no GUI: print the result")
    ap.add_argument("--steps", action="store_true", help="with --cli: list every step")
    args = ap.parse_args(argv)
    if args.cli:
        return run_cli(args)
    from gui.app import CryptoToolApp
    CryptoToolApp(args.algo, args.plaintext, args.key).mainloop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
