"""Known-answer tests:  python -m unittest discover -s python/tests -v   (run from the project root)"""
import hashlib
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from algorithms import ALGORITHMS, chacha20, des, rc4, rsa, sha1  # noqa: E402


class AlgorithmTests(unittest.TestCase):
    def test_des_known_vectors(self):
        self.assertEqual(des.encrypt_block(bytes.fromhex("0123456789ABCDEF"), bytes.fromhex("133457799BBCDFF1")).hex(), "85e813540f0ab405")
        self.assertEqual(des.run(bytes.fromhex("4E6F772069732074"), bytes.fromhex("0123456789ABCDEF")).result["hex"], "3fa40e8a984d4815")

    def test_des_300_vectors_cross_checked_with_openssl(self):
        path = os.path.join(os.path.dirname(__file__), "des_vectors.txt")
        for line in open(path).read().split("\n"):
            k, p, c = line.split()
            self.assertEqual(des.encrypt_block(bytes.fromhex(p), bytes.fromhex(k)).hex(), c)
            self.assertEqual(des.run(bytes.fromhex(p), bytes.fromhex(k)).result["hex"], c)

    def test_sha1_matches_hashlib(self):
        for msg in (b"", b"abc", b"Hello123", b"x" * 55, b"y" * 200):
            self.assertEqual(sha1.digest(msg), hashlib.sha1(msg).digest())
        self.assertEqual(sha1.run(b"abc").result["hex"], "a9993e364706816aba3e25717850c26c9cd0d89d")

    def test_rc4(self):
        self.assertEqual(rc4.encrypt(b"Key", b"Plaintext").hex(), "bbf316e8d940af0ad3")
        self.assertEqual(rc4.run(b"Plaintext", b"Key").result["hex"], "bbf316e8d940af0ad3")

    def test_chacha20_rfc8439_block(self):
        key = bytes(range(32))
        nonce = bytes.fromhex("000000090000004a00000000")
        self.assertEqual(chacha20.block(key, 1, nonce).hex()[:32], "10f1e7e4d13b5915500fdd1fa32071c4")

    def test_rsa_roundtrip(self):
        r = rsa.run(b"Hello", "61,53")
        keys = rsa.make_keys(61, 53)[0]
        w = (keys["n"].bit_length() + 7) // 8
        blocks = bytes.fromhex(r.result["hex"])
        plain = bytes(pow(int.from_bytes(blocks[i:i + w], "big"), keys["d"], keys["n"]) for i in range(0, len(blocks), w))
        self.assertEqual(plain, b"Hello")

    def test_every_algorithm_returns_steps(self):
        for info in ALGORITHMS.values():
            run = info.run(b"Hello123", (info.default_key or "k").encode(), info.default_key)
            self.assertGreater(len(run.steps), 3)
            self.assertTrue(all(s.phase < len(run.phases) and s.frames >= 1 for s in run.steps))


if __name__ == "__main__":
    unittest.main()
