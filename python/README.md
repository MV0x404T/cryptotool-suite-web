# CryptoTool Suite — Python edition

Same modular architecture as the web app (`src/`), implemented with the standard library + tkinter.

```
python/
├── algorithms/        pure logic — every algorithm returns a Run of detailed Steps (no GUI code)
│   ├── des.py  sha1.py  rsa.py  rc4.py  chacha20.py
│   ├── common.py      Step / Run contracts + bit helpers
│   └── __init__.py    registry used by main.py and the GUI
├── gui/               tkinter GUI: app.py (window), views.py (canvas renderers),
│                      animation.py (tween engine, bezier arcs, scramble), themes.py, sound.py
├── tests/             known-answer tests (DES vs OpenSSL, SHA-1 vs hashlib, RC4, RFC 8439 ChaCha20, RSA)
└── main.py            entry point that wires algorithms/ to gui/
```

```bash
python main.py                      # GUI (needs tkinter)
python main.py rsa --plaintext Hi --key 61,53
python main.py des --cli --steps    # headless: result + the list of steps
python -m unittest discover -s tests -v
```
