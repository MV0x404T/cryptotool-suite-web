"""Canvas renderers for the step views (kept separate from the algorithm logic)."""
from __future__ import annotations

from algorithms._des_tables import SBOX
from .animation import AnimationEngine, arc_control, arc_points, bezier
from .themes import blend


def _bits_cols(n: int) -> int:
    return {64: 8, 56: 7, 48: 6, 32: 4, 28: 14}.get(n, 8)


def _grid(cv, x, y, bits, cols, cell, theme, states=None, tag="g"):
    """Draw a bit grid; returns the list of cell centres."""
    centres = []
    for i, b in enumerate(bits):
        cx, cy = x + (i % cols) * (cell + 3), y + (i // cols) * (cell + 3)
        st = (states or {}).get(i, "idle")
        fill = {"idle": theme["cell"], "done": blend(theme["cell"], theme["a1"], .3), "src": theme["a5"],
                "active": theme["a1"], "hot": theme["a4"], "dim": blend(theme["cell"], theme["bg"], .6),
                "zero": blend(theme["cell"], theme["a3"], .45), "one": theme["a5"]}[st]
        cv.create_rectangle(cx, cy, cx + cell, cy + cell, fill=fill, outline=theme["line"], tags=tag)
        cv.create_text(cx + cell / 2, cy + cell / 2, text=str(b), fill=theme["ink"], font=("Consolas", 9, "bold"), tags=tag)
        centres.append((cx + cell / 2, cy + cell / 2))
    return centres


def _label(cv, x, y, text, theme, color="mute", size=10, anchor="nw", bold=False):
    cv.create_text(x, y, text=text, fill=theme[color], anchor=anchor, font=("Consolas", size, "bold" if bold else "normal"))


def draw_view(cv, step, frame: int, theme: dict, engine: AnimationEngine) -> None:
    cv.delete("all")
    v = step.view
    kind = v.get("kind")
    W = max(cv.winfo_width(), 700)
    _label(cv, 14, 10, f"{step.title}", theme, "ink", 15, bold=True)
    if kind == "perm":
        _perm(cv, v, frame, theme, engine, W)
    elif kind == "xor":
        _xor(cv, v, theme, engine, W)
    elif kind == "sbox":
        _sbox(cv, v, frame, theme, engine, W)
    elif kind == "overview":
        _flow(cv, v, theme, engine, W)
    else:
        _dump(cv, v, frame, theme)


# --------------------------------------------------------------------------- permutation
def _perm(cv, v, frame, theme, engine, W):
    n, burst = len(v["output"]), v.get("burst")
    f = n - 1 if burst else frame
    cell = 22
    in_cols, out_cols = _bits_cols(len(v["input"])), _bits_cols(n)
    xin, xout, top = 40, W - 40 - out_cols * (cell + 3), 70
    src_of = {j: i for j, i in v["pairs"]}
    used = set(src_of.values())
    st_in = {i: ("dim" if i not in used else "idle") for i in range(len(v["input"]))}
    for j in range(f + 1):
        st_in[src_of[j]] = "done"
    if not burst:
        st_in[src_of[f]] = "src"
    c_in = _grid(cv, xin, top, v["input"], in_cols, cell, theme, st_in, "in")
    st_out = {j: "done" for j in range(f + 1)}
    if not burst:
        st_out[f] = "active"
    shown = [b if j <= f else "" for j, b in enumerate(v["output"])]
    c_out = _grid(cv, xout, top, shown, out_cols, cell, theme, st_out, "out")
    _label(cv, xin, top - 18, v["in_label"], theme, "a5", 10, bold=True)
    _label(cv, xout, top - 18, v["out_label"], theme, "a1", 10, bold=True)
    for j in range(max(0, f - 4), f + 1):                         # fading arcs
        age = f - j
        pts = arc_points(c_in[src_of[j]], c_out[j], 50)
        cv.create_line(*[c for p in pts for c in p], smooth=True, fill=blend(theme["a1"], theme["bg"], min(.85, age * .2)), width=2)
    # flying dot along the curved path
    p0, p1 = c_in[src_of[f]], c_out[f]
    ctl = arc_control(p0, p1, 50)
    dot = cv.create_oval(0, 0, 0, 0, fill=theme["a4"], outline="")

    def move(t):
        x, y = bezier(p0, ctl, p1, t)
        cv.coords(dot, x - 5, y - 5, x + 5, y + 5)
    engine.tween(engine.BASE_MS * 0.8, move, lambda: cv.delete(dot))
    ty = top + max(len(v["input"]) // in_cols, n // out_cols) * (cell + 3) + 40            # table
    _label(cv, W / 2, ty - 18, "table", theme, "a2", 10, "n", True)
    tc = out_cols
    for k, t in enumerate(v["table"]):
        x, y = W / 2 - tc * 17 + (k % tc) * 34, ty + (k // tc) * 20
        fill = theme["a1"] if k == f else (blend(theme["cell"], theme["a1"], .3) if k < f else theme["cell"])
        cv.create_rectangle(x, y, x + 31, y + 17, fill=fill, outline=theme["line"])
        cv.create_text(x + 15, y + 8, text=str(t), fill=theme["ink"], font=("Consolas", 9))
    _label(cv, 14, ty + (n // tc + 1) * 20 + 10, f"output bit {f + 1}  <-  input bit {v['table'][f]}", theme, "a4", 11)


# --------------------------------------------------------------------------- xor
def _xor(cv, v, theme, engine, W):
    n = len(v["a"])
    per = 24 if n > 32 else n
    cell = min(28, int((W - 160) / per))
    items = []
    for seg in range(n // per):
        y = 60 + seg * 130
        sl = slice(seg * per, seg * per + per)
        for row, (key, color) in enumerate((("a", "a5"), ("b", "a2"))):
            _grid(cv, 90, y + row * (cell + 6), v[key][sl], per, cell, theme, None, key)
        for i, b in enumerate(v["r"][sl]):
            x, yy = 90 + i * (cell + 3), y + 2 * (cell + 6) + 6
            r = cv.create_rectangle(x, yy, x + cell, yy + cell, fill=theme["a5"] if b else blend(theme["cell"], theme["a3"], .45),
                                    outline=theme["line"], state="hidden")
            t = cv.create_text(x + cell / 2, yy + cell / 2, text=str(b), fill=theme["ink"], state="hidden", font=("Consolas", 9, "bold"))
            items.append((r, t))
        cv.create_text(60, y + cell + 12, text="XOR", fill=theme["a4"], font=("Consolas", 11, "bold"))

    def reveal(t):
        for k, (r, tx) in enumerate(items):
            st = "normal" if k < t * len(items) else "hidden"
            cv.itemconfigure(r, state=st)
            cv.itemconfigure(tx, state=st)
    engine.tween(engine.BASE_MS * 2.2, reveal, lambda: reveal(1.0), easing=lambda t: t)


# --------------------------------------------------------------------------- S-box
def _sbox(cv, v, frame, theme, engine, W):
    g = v["groups"][frame]
    _label(cv, 14, 45, "B1..B8 = " + " ".join("".join(map(str, x["bits"])) for x in v["groups"]), theme, "mute", 10)
    x0, y0, cw, ch = 70, 110, 40, 28
    tbl = SBOX[frame]
    for k, val in enumerate(tbl):
        r, c = divmod(k, 16)
        cv.create_rectangle(x0 + c * cw, y0 + r * ch, x0 + c * cw + cw - 2, y0 + r * ch + ch - 2, fill=theme["cell"], outline=theme["line"])
        cv.create_text(x0 + c * cw + cw / 2, y0 + r * ch + ch / 2, text=str(val), fill=theme["ink"], font=("Consolas", 10))
    row_beam = cv.create_rectangle(x0, y0 + g["row"] * ch, x0, y0 + g["row"] * ch + ch - 2, fill=theme["a4"], stipple="gray50", outline="")
    col_beam = cv.create_rectangle(x0 + g["col"] * cw, y0, x0 + g["col"] * cw + cw - 2, y0, fill=theme["a1"], stipple="gray50", outline="")
    hit = cv.create_rectangle(x0 + g["col"] * cw, y0 + g["row"] * ch, x0 + g["col"] * cw + cw - 2, y0 + g["row"] * ch + ch - 2,
                              outline=theme["a4"], width=3, state="hidden")

    def beams(t):
        cv.coords(row_beam, x0, y0 + g["row"] * ch, x0 + t * 16 * cw, y0 + g["row"] * ch + ch - 2)
        cv.coords(col_beam, x0 + g["col"] * cw, y0, x0 + g["col"] * cw + cw - 2, y0 + t * 4 * ch)
    engine.tween(engine.BASE_MS * 1.4, beams, lambda: cv.itemconfigure(hit, state="normal"))
    _label(cv, x0, y0 + 4 * ch + 14,
           f"S{frame + 1}: row = {g['bits'][0]}{g['bits'][5]}b = {g['row']}   col = {''.join(map(str, g['bits'][1:5]))}b = {g['col']}"
           f"   ->   {g['val']} = {''.join(map(str, g['out']))}b", theme, "a4", 12, bold=True)
    done = [b for x in v["groups"][:frame + 1] for b in x["out"]]
    _label(cv, x0, y0 + 4 * ch + 50, "S-box output so far:", theme, "a3", 10, bold=True)
    _grid(cv, x0, y0 + 4 * ch + 72, done, 32, 17, theme, {i: "done" for i in range(len(done))}, "o")


# --------------------------------------------------------------------------- overview flow (with data pulse)
def _flow(cv, v, theme, engine, W):
    flow = [x for x in v["flow"] if x != "|"]
    bw, gap, y = 104, 22, 120
    per = max(1, int((W - 40) // (bw + gap)))
    pos = []
    for i, name in enumerate(flow):
        x, yy = 20 + (i % per) * (bw + gap), y + (i // per) * 90
        cv.create_rectangle(x, yy, x + bw, yy + 46, fill=theme["panel2"], outline=theme["a1"], width=2)
        cv.create_text(x + bw / 2, yy + 23, text=name, fill=theme["ink"], font=("Consolas", 10, "bold"))
        pos.append((x, yy))
    for i in range(len(pos) - 1):
        (x1, y1), (x2, y2) = pos[i], pos[i + 1]
        if y1 == y2:
            cv.create_line(x1 + bw, y1 + 23, x2, y2 + 23, fill=theme["a1"], arrow="last", width=2)
    dot = cv.create_oval(0, 0, 0, 0, fill=theme["a4"], outline="")

    def travel(t):
        k = min(len(pos) - 1, int(t * len(pos)))
        x, yy = pos[k]
        cv.coords(dot, x + bw / 2 - 6, yy - 12, x + bw / 2 + 6, yy)
    engine.tween(engine.BASE_MS * 5, travel)
    for i, (k, val) in enumerate(v.get("info", {}).items()):
        _label(cv, 20, 300 + i * 22, f"{k}: {val}", theme, "a1", 11)


# --------------------------------------------------------------------------- generic fallback
def _dump(cv, v, frame, theme):
    y, grid_done = 50, False
    _label(cv, 14, y, f"frame {frame + 1}", theme, "a4", 10)
    y += 24
    for k, val in v.items():
        if k == "kind":
            continue
        if isinstance(val, list) and val and all(x in (0, 1) for x in val) and not grid_done and len(val) <= 128:
            _label(cv, 14, y, k, theme, "a2", 10, bold=True)
            _grid(cv, 14, y + 16, val, _bits_cols(len(val)), 18, theme)
            y += 16 + ((len(val) - 1) // _bits_cols(len(val)) + 1) * 21 + 12
            grid_done = True
            continue
        text = str(val if not isinstance(val, int) or k in ("round", "index") else f"{val} (0x{val:x})")
        _label(cv, 14, y, f"{k}: {text[:150]}", theme, "ink", 10)
        y += 20
        if y > 600:
            break
