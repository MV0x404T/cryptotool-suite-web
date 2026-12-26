"""Dark neon themes (colour palettes) for the tkinter GUI."""
from __future__ import annotations

THEMES = [
    dict(id="cyan", name="Midnight Cyan", bg="#050816", bg2="#080d20", panel="#0c1330", panel2="#111b3f",
         line="#1c2b5a", ink="#e8f0ff", mute="#8497c9", cell="#0f1a3a",
         a1="#22d3ee", a2="#a78bfa", a3="#34d399", a4="#fbbf24", a5="#f472b6"),
    dict(id="violet", name="Violet Pulse", bg="#0a0516", bg2="#0f0824", panel="#160c33", panel2="#1e1146",
         line="#33206b", ink="#f1e9ff", mute="#a190d6", cell="#190f3b",
         a1="#c084fc", a2="#22d3ee", a3="#a3e635", a4="#fbbf24", a5="#fb7185"),
    dict(id="emerald", name="Emerald Matrix", bg="#030d0b", bg2="#06150f", panel="#0a1f18", panel2="#0f2b22",
         line="#1a4a3a", ink="#e6fff5", mute="#7fb8a3", cell="#0c241b",
         a1="#34d399", a2="#22d3ee", a3="#a3e635", a4="#fbbf24", a5="#f472b6"),
    dict(id="rose", name="Neon Rose", bg="#12060d", bg2="#1a0a14", panel="#25101e", panel2="#331528",
         line="#5a2444", ink="#ffeef5", mute="#c99ab3", cell="#2a1222",
         a1="#fb7185", a2="#fbbf24", a3="#34d399", a4="#38bdf8", a5="#c084fc"),
]


def blend(c1: str, c2: str, t: float) -> str:
    """Linear blend between two #rrggbb colours (t = 0 -> c1, t = 1 -> c2)."""
    a = [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(c2[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(round(x + (y - x) * t) for x, y in zip(a, b))
