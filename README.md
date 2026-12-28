# CryptoTool Suite

**Interactive, animated, step-by-step cryptography lab** — built with **React**, **TypeScript**, **Vite**, and **Tailwind CSS** (plus a companion **Python / Tkinter** edition).

Learn how classic and modern cryptographic algorithms actually work by watching every permutation, shift, XOR, S-box lookup, modular exponentiation, and key exchange step unfold live in your browser.

---

## Algorithms Included

| Algorithm | Type | Mode | Highlights |
| --- | --- | --- | --- |
| **DES** | Symmetric block cipher (64-bit) | Encrypt / Decrypt | Full key schedule (PC-1, circular left shifts, PC-2), IP, 16 Feistel rounds (E, XOR, S-Boxes, P), final swap, IP⁻¹ |
| **AES-128** | Symmetric block cipher (128-bit) | Encrypt / Decrypt | FIPS 197 Key Expansion (RotWord, SubWord, Rcon), column-major 4×4 State, SubBytes (16×16 S-Box), ShiftRows, MixColumns in GF(2⁸), AddRoundKey (and full inverse rounds) |
| **SHA-1** | Cryptographic hash (160-bit) | Hash | Message padding, 16 → 80 word schedule, 80 compression rounds across A–E, final digest addition |
| **RSA** | Asymmetric public-key cipher | Encrypt / Decrypt | Prime checks, `n`, `φ(n)`, `e`, extended Euclidean `d`, square-and-multiply trace with modular ring |
| **Diffie-Hellman** | Key exchange protocol | Key Exchange | Public `(p, g)` validation, primitive root order, private keys `(a, b)`, channel exchange with Eve, shared secret verification |
| **RC4** | Stream cipher | Encrypt / Decrypt | 256-byte KSA initialization & scrambling swaps, PRGA keystream generation & XOR |
| **ChaCha20** | Modern ARX stream cipher | Encrypt / Decrypt | RFC 8439 4×4 matrix setup, 20 ARX quarter-rounds (column & diagonal), add original state, little-endian serialize & XOR |

> **Educational purpose only:** Textbook/small-parameter modes are used for visualization clarity and must not be used for real-world security.

---

## Key Features

- **Step-by-Step Animated Visualizer** — Play, pause, step forward/backward, skip phases, scrub the timeline, or adjust animation speed (`0.5x`–`4x`).
- **Encrypt / Decrypt Mode** — Built-in mode switcher with a one-click **Use Output** button to move output hex directly into the input for round-trip verification (on `DES`, `AES-128`, `RSA`, `RC4`, and `ChaCha20`).
- **Instant Encrypt / Decrypt Mode** — Jump straight to the final result with a scanline reveal.
- **Bilingual Theory Panel** — English UI by default, with a compact **EN / عربي** toggle inside the **Theory Explanation** card to translate step explanations and notes.
- **Full Study Guide & PDF Report** — One-click **Study Guide** button in the top bar opens a standalone, professor-style bilingual HTML page (EN + عربي) in a new tab with core concepts, pseudocode, official constants/tables, complete step-by-step trace, **Download HTML**, and **Print / Export PDF**.
- **Live Output & Bit-Origin Hover** — Real-time Hex & Binary previews; hover any bit or byte to trace where it came from.
- **14 Built-in Themes** — With a smooth **View Transitions** circular reveal animation (`Midnight Cyan`, `Violet Pulse`, `Emerald Matrix`, `Neon Rose`, `OLED Black`, `Arctic Light`, `Solar Amber`, `Abyssal Ocean`, `Crimson Night`, `Tokyo Night`, `Forest Moss`, `Solarized Dark`, `Nordic Ice`, `Cyber Synth`).
- **Customizable Layout** — Per-panel **Zoom (`70%`–`130%`)** and **Show / Hide** toggles in **Settings** (persisted in `localStorage`).
- **Modular Animations & Mouse Effects** — 10 individually toggleable effects in **Settings**:
  - *Mouse Effects:* Spotlight Border Glow, Background Grid Spotlight, Cipher Trail, Subtle 3D Tilt, Click Pulse Ring, Magnetic Buttons
  - *Motion & Transitions:* Title Cipher Decode, Smooth Section Transitions, Success Glow Burst, Ambient Aurora Drift
- **Built-in Utilities** — Cryptographically secure **Key Generator** (`crypto.getRandomValues`) and in-browser **Benchmarks**.
- **Accessibility** — Full **Reduced Motion** support (disables animations and mouse effects automatically) + keyboard shortcuts (`→` Next Step, `Space` Play / Pause).

---

## Tech Stack

- **Web App (`src/`):** React 19, TypeScript, Vite 7, Tailwind CSS 4, `vite-plugin-singlefile`
- **Python Edition (`python/`):** Python 3 standard library + Tkinter (DES, SHA-1, RSA, RC4, ChaCha20)

---

## Getting Started

### Web App

```bash
npm install
npm run dev
```

*(On Windows PowerShell, if scripts are restricted, use `npm.cmd install` and `npm.cmd run dev`.)*

Open the local URL shown by Vite (usually `http://localhost:5173`).

#### Production Build

```bash
npm run build
npm run preview
```

Because `vite-plugin-singlefile` is enabled, `dist/index.html` is a standalone single-file bundle you can open directly in any browser or host easily on GitHub Pages / Vercel / Netlify.

### Python Edition

```bash
cd python
python main.py                      # Launch Tkinter GUI
python main.py rsa --plaintext Hi --key 61,53
python main.py des --cli --steps    # Headless CLI with step output
python -m unittest discover -s tests -v
```

---

## Project Structure

```text
├── src/
│   ├── algorithms/       # Pure algorithm logic (no GUI code)
│   │   ├── des.ts  aes.ts  sha1.ts  rsa.ts  dh.ts  rc4.ts  chacha20.ts
│   │   ├── bits.ts       # Bit/byte/hex/base64 helpers
│   │   ├── types.ts      # Shared step & run contracts
│   │   └── index.ts      # Algorithm registry
│   ├── gui/
│   │   ├── views/        # Algorithm-specific interactive visualizers
│   │   ├── viz/          # SVG primitives, flowcharts, widgets
│   │   ├── effects.ts    # Mouse & motion effects engine
│   │   ├── i18n.ts       # UI strings & language context
│   │   ├── i18n-theory.ts# English translations for Theory panel
│   │   ├── themes.ts     # 14 color themes
│   │   ├── sound.ts      # Synthesized Web Audio feedback
│   │   └── ...           # App shell, Sidebar, TopBar, RightPanel, Utilities
│   ├── App.tsx
│   └── index.css
├── python/               # Companion Python/Tkinter edition + unit tests
├── index.html
├── package.json
└── vite.config.ts
```

---

## License

Released under the [MIT License](LICENSE). Feel free to explore, learn, and fork it!
