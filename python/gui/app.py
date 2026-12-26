"""CryptoTool Suite — tkinter GUI. Knows nothing about algorithm internals: it only consumes `Run` / `Step`."""
from __future__ import annotations

import math
import random
import string
import time
import tkinter as tk
from typing import Optional, Tuple

from algorithms import ALGORITHMS, chacha20, des, rc4, rsa, sha1
from .animation import AnimationEngine
from .sound import Sound
from .themes import THEMES, blend
from .views import draw_view

Pos = Tuple[int, int]
MONO = ("Consolas", 10)


def to_bytes(text: str, mode: str) -> bytes:
    if mode == "hex":
        c = "".join(ch for ch in text if ch in string.hexdigits)
        return bytes.fromhex(c + "0" * (len(c) % 2))
    return text.encode("utf-8")


class CryptoToolApp(tk.Tk):
    def __init__(self, algo: str = "des", plaintext: str = "Hello123", key: Optional[str] = None):
        super().__init__()
        self.title("CryptoTool Suite")
        self.geometry("1500x900")
        self.minsize(1150, 720)
        self.engine, self.sound = AnimationEngine(self), Sound(self)
        self.theme_idx, self.theme = 0, THEMES[0]
        self.algo_id = algo
        self.keys = {k: v.default_key for k, v in ALGORITHMS.items()}
        if key is not None:
            self.keys[algo] = key
        self.plain_var, self.key_var = tk.StringVar(value=plaintext), tk.StringVar(value=self.keys[algo])
        self.plain_mode, self.key_mode = tk.StringVar(value="text"), tk.StringVar(value="text")
        self.instant_mode, self.speed_var = tk.BooleanVar(value=False), tk.DoubleVar(value=1.0)
        self.run = None
        self.pos: Optional[Pos] = None
        self.playing, self._job, self._rebuild_job = False, None, None
        self.build()
        self.bind("<Right>", lambda e: self.next_step())
        self.bind("<space>", lambda e: self.pause() if self.playing else self.start())
        self.rebuild_run()

    # ================================================================== layout
    def build(self):
        for w in self.winfo_children():
            w.destroy()
        t = self.theme
        self.configure(bg=t["bg"])
        mk = lambda parent, **kw: tk.Frame(parent, bg=kw.pop("bg", t["panel"]), **kw)
        btn = lambda parent, text, cmd, color=None: tk.Button(
            parent, text=text, command=cmd, bg=color or t["panel2"], fg="#03101a" if color else t["ink"], relief="flat",
            activebackground=t["a1"], activeforeground="#03101a", bd=0, padx=12, pady=6, font=("Segoe UI", 9, "bold"), cursor="hand2")

        # ---- left sidebar
        side = mk(self, width=250)
        side.pack(side="left", fill="y")
        side.pack_propagate(False)
        tk.Label(side, text="CryptoTool Suite", bg=t["panel"], fg=t["a1"], font=("Segoe UI", 15, "bold")).pack(anchor="w", padx=14, pady=(14, 0))
        tk.Label(side, text="Learn cryptography by watching it run", bg=t["panel"], fg=t["mute"], font=("Segoe UI", 8)).pack(anchor="w", padx=14)
        self._section(side, "ALGORITHMS")
        self.algo_buttons = {}
        for info in ALGORITHMS.values():
            b = tk.Button(side, text=f"  {info.name}   ·  {info.kind}", anchor="w", relief="flat", bd=0, padx=10, pady=5, cursor="hand2",
                          font=("Segoe UI", 9, "bold"), command=lambda i=info.id: self.select_algo(i))
            b.pack(fill="x", padx=10, pady=1)
            self.algo_buttons[info.id] = b
        self._section(side, "GUIDED WORKFLOW STEPS")
        self.phase_frame = mk(side)
        self.phase_frame.pack(fill="x", padx=14)
        self._section(side, "UTILITIES")
        for text, cmd in (("Key Generator", self.key_generator), ("Benchmarks", self.benchmarks), ("Settings", self.settings)):
            b = tk.Button(side, text=f"  {text}", anchor="w", relief="flat", bd=0, bg=t["panel"], fg=t["ink"], padx=10, pady=4,
                          activebackground=t["panel2"], activeforeground=t["a1"], cursor="hand2", font=("Segoe UI", 9), command=cmd)
            b.pack(fill="x", padx=10)

        # ---- main column
        main = tk.Frame(self, bg=t["bg"])
        main.pack(side="left", fill="both", expand=True)
        top = mk(main)
        top.pack(fill="x", padx=8, pady=8)
        row1 = mk(top)
        row1.pack(fill="x", padx=10, pady=(8, 2))
        self.pt_info, self.key_info = tk.StringVar(), tk.StringVar()
        for col, (label, var, mode, info) in enumerate((("PLAINTEXT", self.plain_var, self.plain_mode, self.pt_info),
                                                       ("KEY / SEED", self.key_var, self.key_mode, self.key_info))):
            box = mk(row1)
            box.grid(row=0, column=col, sticky="we", padx=6)
            row1.columnconfigure(col, weight=1)
            head = mk(box)
            head.pack(fill="x")
            tk.Label(head, text=label, bg=t["panel"], fg=t["mute"], font=("Segoe UI", 8, "bold")).pack(side="left")
            for m in ("text", "hex"):
                tk.Radiobutton(head, text=m.upper(), variable=mode, value=m, indicatoron=False, bg=t["panel2"], fg=t["ink"], selectcolor=t["a1"],
                               bd=0, padx=6, font=("Segoe UI", 7, "bold"), command=self.schedule_rebuild).pack(side="left", padx=2)
            e = tk.Entry(box, textvariable=var, bg=t["bg"], fg=t["ink"], insertbackground=t["a1"], relief="flat", font=("Consolas", 11),
                         highlightthickness=1, highlightbackground=t["line"], highlightcolor=t["a1"])
            e.pack(fill="x", ipady=4, pady=2)
            if col == 1:
                self.key_entry = e
            tk.Label(box, textvariable=info, bg=t["panel"], fg=t["mute"], justify="left", anchor="w", font=("Consolas", 8)).pack(fill="x")
        for v in (self.plain_var, self.key_var):
            v.trace_add("write", lambda *a: self.schedule_rebuild())
        row2 = mk(top)
        row2.pack(fill="x", padx=10, pady=(4, 10))
        btn(row2, "▶ Start", self.start, t["a1"]).pack(side="left", padx=3)
        btn(row2, "Next Step", self.next_step).pack(side="left", padx=3)
        btn(row2, "Pause", self.pause).pack(side="left", padx=3)
        btn(row2, "Reset", self.reset).pack(side="left", padx=3)
        tk.Label(row2, text="Animation Speed", bg=t["panel"], fg=t["mute"], font=("Segoe UI", 8, "bold")).pack(side="left", padx=(16, 4))
        tk.Scale(row2, from_=0.5, to=4.0, resolution=0.25, orient="horizontal", variable=self.speed_var, length=170, bg=t["panel"], fg=t["a1"],
                 troughcolor=t["line"], highlightthickness=0, bd=0, command=lambda v: setattr(self.engine, "speed", float(v)), showvalue=True).pack(side="left")
        btn(row2, "⚡ Instant Encrypt", self.instant, t["a4"]).pack(side="right", padx=3)
        tk.Checkbutton(row2, text="Instant Mode", variable=self.instant_mode, bg=t["panel"], fg=t["ink"], selectcolor=t["panel2"],
                       activebackground=t["panel"], activeforeground=t["a1"], font=("Segoe UI", 9)).pack(side="right", padx=6)
        btn(row2, "🎨 Theme", self.change_theme).pack(side="right", padx=3)
        self.mute_btn = btn(row2, "🔇 Unmute" if self.sound.muted else "🔊 Mute", self.toggle_mute)
        self.mute_btn.pack(side="right", padx=3)

        body = tk.Frame(main, bg=t["bg"])
        body.pack(fill="both", expand=True, padx=8, pady=(0, 8))
        center = mk(body)
        center.pack(side="left", fill="both", expand=True)
        self.progress = tk.Canvas(center, height=6, bg=t["line"], highlightthickness=0)
        self.progress.pack(fill="x")
        self.cv = tk.Canvas(center, bg=t["bg2"], highlightthickness=0)
        self.cv.pack(fill="both", expand=True)
        self.cv.bind("<Configure>", lambda e: self.render(animate=False))
        right = mk(body, width=380)
        right.pack(side="left", fill="y", padx=(8, 0))
        right.pack_propagate(False)
        tk.Label(right, text="THEORY EXPLANATION", bg=t["panel"], fg=t["a1"], font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=12, pady=(10, 2))
        self.theory = tk.Text(right, height=13, wrap="word", bg=t["panel"], fg=t["ink"], relief="flat", font=("Segoe UI", 10), padx=12, state="disabled")
        self.theory.pack(fill="x")
        tk.Label(right, text="FINAL OUTPUT · LIVE PREVIEW", bg=t["panel"], fg=t["a3"], font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=12, pady=(10, 2))
        self.out = tk.Text(right, wrap="char", bg=t["bg"], fg=t["a1"], relief="flat", font=("Consolas", 10), padx=10, pady=8, state="disabled")
        self.out.pack(fill="both", expand=True, padx=10, pady=(0, 10))
        for tag, col in (("lbl", t["a4"]), ("hex", t["a1"]), ("one", t["a5"]), ("zero", t["mute"]), ("fin", t["a3"])):
            self.theory.tag_configure(tag, foreground=col)
            self.out.tag_configure(tag, foreground=col)
        self.refresh_algo_buttons()
        self.update_info()

    def _section(self, parent, text):
        tk.Label(parent, text=text, bg=self.theme["panel"], fg=self.theme["mute"], font=("Segoe UI", 8, "bold")).pack(anchor="w", padx=14, pady=(14, 4))

    # ================================================================== state
    def info(self):
        return ALGORITHMS[self.algo_id]

    def inputs(self):
        info = self.info()
        pt = to_bytes(self.plain_var.get(), self.plain_mode.get())
        key_mode = "text" if self.algo_id == "rsa" else self.key_mode.get()
        return pt, to_bytes(self.key_var.get(), key_mode), self.key_var.get()

    def update_info(self):
        pt, key, _ = self.inputs()
        f = lambda b: f"HEX {b[:20].hex(' ')}{' …' if len(b) > 20 else ''}\nBIN {' '.join(format(x, '08b') for x in b[:6])}{' …' if len(b) > 6 else ''}"
        self.pt_info.set(f(pt))
        self.key_info.set(f(key) if self.info().uses_key else "(this algorithm has no key)")

    def select_algo(self, algo_id: str):
        self.keys[self.algo_id] = self.key_var.get()
        self.algo_id = algo_id
        self.key_var.set(self.keys[algo_id])
        self.key_entry.configure(state="normal" if self.info().uses_key else "disabled")
        self.sound.play("click")
        self.refresh_algo_buttons()
        self.rebuild_run()

    def refresh_algo_buttons(self):
        t = self.theme
        for i, b in self.algo_buttons.items():
            on = i == self.algo_id
            b.configure(bg=t["panel2"] if on else t["panel"], fg=t["a1"] if on else t["ink"], activebackground=t["panel2"], activeforeground=t["a1"])
        self.key_entry.configure(state="normal" if self.info().uses_key else "disabled")

    def schedule_rebuild(self):
        if self._rebuild_job:
            self.after_cancel(self._rebuild_job)
        self.update_info()
        self._rebuild_job = self.after(200, self.rebuild_run)

    def rebuild_run(self):
        self._rebuild_job = None
        self.pause()
        pt, key, key_text = self.inputs()
        try:
            self.run = self.info().run(pt, key, key_text)
        except Exception as exc:                      # keep the GUI alive on bad input
            self.run = None
            self.cv.delete("all")
            self.cv.create_text(20, 20, anchor="nw", text=f"Invalid input: {exc}", fill=self.theme["a5"], font=MONO)
            return
        self.pos = None
        if self.instant_mode.get():
            self.instant()
        else:
            self.render()

    # ================================================================== rendering
    def step_at(self):
        s, f = self.pos or (0, 0)
        return self.run.steps[s], f

    def render(self, animate: bool = True):
        if not self.run:
            return
        step, frame = self.step_at()
        if not animate:
            self.engine.cancel_all()
        draw_view(self.cv, step, frame, self.theme, self.engine)
        # theory
        self._write(self.theory, [(step.title + "\n", "lbl"), (self.run.phases[step.phase] + "\n\n", "hex"), (step.theory, None)])
        # live preview (permutations reveal one bit per frame)
        pv = step.preview or {}
        bin_, hex_ = pv.get("bin", ""), pv.get("hex", "")
        v = step.view
        if v.get("kind") == "perm" and not v.get("burst") and self.pos:
            n = frame + 1
            bin_ = bin_[:n] + "·" * (len(bin_) - n)
            hex_ = hex_[:n // 4] + "·" * (len(hex_) - n // 4)
        self._show_output(pv.get("label", ""), hex_, bin_, final=self.finished())
        # progress + phases
        total = len(self.run.steps)
        frac = 0 if not self.pos else (self.pos[0] + (self.pos[1] + 1) / step.frames) / total
        self.progress.delete("all")
        self.progress.create_rectangle(0, 0, self.progress.winfo_width() * frac, 6, fill=self.theme["a1"], outline="")
        self.refresh_phases(step.phase)

    def _write(self, widget, parts):
        widget.configure(state="normal")
        widget.delete("1.0", "end")
        for text, tag in parts:
            widget.insert("end", text, tag or ())
        widget.configure(state="disabled")

    def _show_output(self, label, hex_, bin_, final=False):
        grp = lambda s, n: " ".join(s[i:i + n] for i in range(0, len(s), n))
        self.out.configure(state="normal")
        self.out.delete("1.0", "end")
        self.out.insert("end", ("✔ Ciphertext ready\n" if final else f"{label}\n"), "fin" if final else "lbl")
        self.out.insert("end", "\nHEX\n" + grp(hex_[:192], 2) + "\n", "fin" if final else "hex")
        self.out.insert("end", "\nBINARY\n")
        for i, chunk in enumerate(grp(bin_[:384], 8)):
            self.out.insert("end", chunk, "one" if chunk == "1" else "zero" if chunk in "0·" else ())
        self.out.configure(state="disabled")

    def refresh_phases(self, active: int):
        for w in self.phase_frame.winfo_children():
            w.destroy()
        t = self.theme
        done_all = self.finished()
        for i, name in enumerate(self.run.phases):
            if not self.pos:
                mark, color = "○", t["mute"]
            elif done_all or i < active:
                mark, color = "✔", t["a1"]
            elif i == active:
                mark, color = "●", t["a4"]
            else:
                mark, color = "○", t["mute"]
            tk.Label(self.phase_frame, text=f"{mark}  {name}", bg=t["panel"], fg=color, anchor="w", font=("Segoe UI", 9, "bold" if i == active else "normal")).pack(fill="x")

    def finished(self) -> bool:
        return bool(self.run and self.pos and self.pos == (len(self.run.steps) - 1, self.run.steps[-1].frames - 1))

    # ================================================================== controls
    def advance(self) -> bool:
        if not self.run:
            return False
        if not self.pos:
            self.pos = (0, 0)
        else:
            s, f = self.pos
            if f < self.run.steps[s].frames - 1:
                self.pos = (s, f + 1)
            elif s < len(self.run.steps) - 1:
                self.pos = (s + 1, 0)
            else:
                return False
        step, frame = self.step_at()
        self.sound.play("swap" if step.view.get("kind") == "swap" and frame == 0 else "tick" if step.frames > 1 else "step")
        self.render()
        return True

    def start(self):
        if not self.run:
            return
        if self.instant_mode.get():
            return self.instant()
        if self.finished() or not self.pos:
            self.pos = None
        self.sound.play("click")
        self.playing = True
        self._tick()

    def _tick(self):
        if not self.playing:
            return
        if not self.advance():
            self.playing = False
            self.sound.play("done")
            return
        step, _ = self.step_at()
        ms = 110 if step.frames >= 16 else 1300
        self._job = self.after(int(ms / self.engine.speed), self._tick)

    def pause(self):
        self.playing = False
        if self._job:
            self.after_cancel(self._job)
            self._job = None

    def next_step(self):
        self.pause()
        if self.instant_mode.get():
            return self.instant()
        self.advance()

    def reset(self):
        self.pause()
        self.engine.cancel_all()
        self.pos = None
        self.render()

    def instant(self):
        """Skip all steps: jump to the final state and scramble the output box for a moment."""
        if not self.run:
            return
        self.pause()
        last = len(self.run.steps) - 1
        self.pos = (last, self.run.steps[last].frames - 1)
        self.render()
        self.sound.play("done")
        res = self.run.result
        self.engine.scramble(res["hex"][:192], "0123456789abcdef", lambda s: self._show_output("Ciphertext", s, res["bin"], final=True), 900)

    def toggle_mute(self):
        self.sound.muted = not self.sound.muted
        self.mute_btn.configure(text="🔇 Unmute" if self.sound.muted else "🔊 Mute")

    def change_theme(self):
        """Theme switch with an expanding ripple painted over the workspace."""
        nxt_idx = (self.theme_idx + 1) % len(THEMES)
        nxt = THEMES[nxt_idx]
        w, h = max(self.cv.winfo_width(), 400), max(self.cv.winfo_height(), 300)
        cx, cy, maxr = w - 40, 30, math.hypot(w, h)
        ring = self.cv.create_oval(cx, cy, cx, cy, fill=nxt["panel2"], stipple="gray50", outline=nxt["a1"], width=3)

        def grow(t):
            r = t * maxr
            self.cv.coords(ring, cx - r, cy - r, cx + r, cy + r)

        def done():
            self.theme_idx, self.theme = nxt_idx, nxt
            self.sound.play("step")
            self.build()
            self.render(animate=False)
        self.engine.tween(700, grow, done)

    # ================================================================== utilities
    def key_generator(self):
        pool = string.ascii_letters + string.digits + "!@#$%&*"
        if self.algo_id == "rsa":
            primes = [n for n in range(1000, 40000) if rsa.is_prime(n)]
            p, q = random.sample(primes, 2)
            new = f"{p},{q}"
        else:
            new = "".join(random.SystemRandom().choice(pool) for _ in range({"des": 8, "rc4": 16, "chacha20": 32}.get(self.algo_id, 8)))
        self.key_var.set(new)
        self.sound.play("click")

    def benchmarks(self):
        win = tk.Toplevel(self, bg=self.theme["panel"])
        win.title("Benchmarks")
        cv = tk.Canvas(win, width=560, height=260, bg=self.theme["bg"], highlightthickness=0)
        cv.pack(padx=10, pady=10)
        msg, k8, k32 = bytes(1024), bytes(8), bytes(range(32))
        tests = [("DES (8 B)", lambda: des.encrypt_block(k8, k8), 8), ("SHA-1 (1 KB)", lambda: sha1.digest(msg), 1024),
                 ("RSA (8 B)", lambda: rsa.encrypt_bytes(k8, "61,53"), 8), ("RC4 (1 KB)", lambda: rc4.encrypt(k8, msg), 1024),
                 ("ChaCha20 (64 B)", lambda: chacha20.block(k32, 1, bytes(12)), 64)]
        results = []
        for i, (name, fn, nbytes) in enumerate(tests):
            n, t0 = 0, time.perf_counter()
            while time.perf_counter() - t0 < 0.15:
                fn()
                n += 1
            results.append((name, n * nbytes / 1024 / (time.perf_counter() - t0)))
        top = max(math.log10(r + 1) for _, r in results)
        for i, (name, kbps) in enumerate(results):
            y = 20 + i * 44
            cv.create_text(10, y, anchor="nw", text=f"{name}   {kbps:,.0f} KB/s", fill=self.theme["ink"], font=MONO)
            bar = cv.create_rectangle(10, y + 18, 10, y + 30, fill=self.theme["a1"], outline="")
            self.engine.tween(900, lambda t, b=bar, w=math.log10(kbps + 1) / top * 520, yy=y: cv.coords(b, 10, yy + 18, 10 + w * t, yy + 30))

    def settings(self):
        win = tk.Toplevel(self, bg=self.theme["panel"])
        win.title("Settings")
        t = self.theme
        tk.Checkbutton(win, text="Mute sound effects", bg=t["panel"], fg=t["ink"], selectcolor=t["panel2"], command=self.toggle_mute).pack(anchor="w", padx=16, pady=6)
        tk.Checkbutton(win, text="Instant Mode", variable=self.instant_mode, bg=t["panel"], fg=t["ink"], selectcolor=t["panel2"]).pack(anchor="w", padx=16, pady=6)
        tk.Label(win, text="Theme: press the 🎨 Theme button in the top bar.", bg=t["panel"], fg=t["mute"]).pack(padx=16, pady=(6, 14))
