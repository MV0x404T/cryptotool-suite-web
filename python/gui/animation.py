"""Tiny animation engine: tweens, bezier arcs, scramble text. All durations scale with `speed` (0.5x - 4x)."""
from __future__ import annotations

import random
import time
from typing import Callable, Optional, Tuple

Point = Tuple[float, float]


def ease_in_out(t: float) -> float:
    return t * t * (3 - 2 * t)


def bezier(p0: Point, c: Point, p1: Point, t: float) -> Point:
    u = 1 - t
    return (u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1])


def arc_control(p0: Point, p1: Point, lift: float = 55.0) -> Point:
    return ((p0[0] + p1[0]) / 2, min(p0[1], p1[1]) - lift - abs(p1[0] - p0[0]) * 0.08)


def arc_points(p0: Point, p1: Point, lift: float = 55.0, n: int = 24):
    c = arc_control(p0, p1, lift)
    return [bezier(p0, c, p1, i / n) for i in range(n + 1)]


class AnimationEngine:
    BASE_MS = 450.0

    def __init__(self, root):
        self.root = root
        self.speed = 1.0
        self._gen = 0                      # bumping the generation cancels every running tween

    @property
    def dur(self) -> float:
        return self.BASE_MS / self.speed

    def cancel_all(self) -> None:
        self._gen += 1

    def tween(self, ms: float, update: Callable[[float], None], done: Optional[Callable[[], None]] = None,
              delay: float = 0.0, easing: Callable[[float], float] = ease_in_out) -> None:
        gen, total = self._gen, max(16.0, ms / self.speed)

        def start():
            t0 = time.perf_counter()

            def tick():
                if gen != self._gen:
                    return
                p = min(1.0, (time.perf_counter() - t0) * 1000 / total)
                update(easing(p))
                if p < 1.0:
                    self.root.after(16, tick)
                elif done:
                    done()
            tick()
        if delay > 0:
            self.root.after(int(delay / self.speed), start)
        else:
            start()

    def scramble(self, final: str, charset: str, update: Callable[[str], None], ms: float = 900) -> None:
        """Instant-mode effect: random characters that settle from left to right."""
        def step(p: float):
            k = int(p * len(final))
            update(final[:k] + "".join(random.choice(charset) for _ in range(len(final) - k)))
        self.tween(ms, step, lambda: update(final), easing=lambda t: t)
