"""Light sound effects. Uses winsound on Windows, otherwise the Tk bell (throttled). Can be muted."""
from __future__ import annotations

import threading
import time

try:                                     # pragma: no cover - platform specific
    import winsound
except ImportError:                      # Linux / macOS
    winsound = None

FREQ = {"tick": (1500, 25), "step": (700, 60), "swap": (520, 110), "done": (880, 180), "click": (900, 35)}


class Sound:
    def __init__(self, root):
        self.root = root
        self.muted = False
        self._last = 0.0

    def play(self, kind: str) -> None:
        now = time.monotonic()
        if self.muted or now - self._last < 0.05:
            return
        self._last = now
        freq, ms = FREQ.get(kind, (800, 40))
        if winsound:
            threading.Thread(target=winsound.Beep, args=(freq, ms), daemon=True).start()
        elif kind in ("swap", "done"):
            try:
                self.root.bell()
            except Exception:
                pass
