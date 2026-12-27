// Mouse-interactive & motion effects engine (zero React re-renders on mousemove).
import { useEffect, useRef, useState } from 'react';

export type FxId =
  | 'spotlightBorder'
  | 'gridSpotlight'
  | 'cipherTrail'
  | 'tilt3d'
  | 'clickPulse'
  | 'textScramble'
  | 'smoothSwitch'
  | 'successBurst'
  | 'magneticButtons'
  | 'auroraDrift'
  | 'frostedGlass'
  | 'floatingOrbs'
  | 'slidingPill'
  | 'shimmerButtons'
  | 'staggerCascade'
  | 'liveRunningPulse';

export type FxConfig = Record<FxId, boolean>;

export const DEFAULT_FX: FxConfig = {
  spotlightBorder: true,
  gridSpotlight: true,
  cipherTrail: true,
  tilt3d: true,
  clickPulse: true,
  textScramble: true,
  smoothSwitch: true,
  successBurst: true,
  magneticButtons: true,
  auroraDrift: true,
  frostedGlass: true,
  floatingOrbs: true,
  slidingPill: true,
  shimmerButtons: true,
  staggerCascade: true,
  liveRunningPulse: true,
};

export interface FxMeta {
  id: FxId;
  group: 'glass' | 'mouse' | 'motion';
  label: string;
  sub: string;
}

export const FX_META: FxMeta[] = [
  // Glass & Atmosphere
  { id: 'frostedGlass', group: 'glass', label: 'Frosted Glass & Shine', sub: 'Deeper translucent blur with a crisp top glass edge highlight.' },
  { id: 'floatingOrbs', group: 'glass', label: 'Floating Neon Orbs', sub: 'Soft blurred color orbs drift behind the frosted glass panels.' },
  { id: 'auroraDrift', group: 'glass', label: 'Ambient Aurora Drift', sub: 'Slow continuous drift on the background corner glow gradients.' },
  // Mouse-interactive
  { id: 'spotlightBorder', group: 'mouse', label: 'Spotlight Border Glow', sub: 'Panel borders illuminate subtly where the cursor hovers.' },
  { id: 'gridSpotlight', group: 'mouse', label: 'Background Grid Spotlight', sub: 'A soft radial light reveals the background grid around the cursor.' },
  { id: 'cipherTrail', group: 'mouse', label: 'Cipher Trail', sub: 'Faint fading 0 / 1 / hex glyphs trail behind the moving mouse.' },
  { id: 'tilt3d', group: 'mouse', label: 'Subtle 3D Tilt', sub: 'Theme and algorithm cards gently tilt toward the pointer.' },
  { id: 'clickPulse', group: 'mouse', label: 'Click Pulse Ring', sub: 'A thin neon ring expands and fades on every mouse click.' },
  { id: 'magneticButtons', group: 'mouse', label: 'Magnetic Buttons', sub: 'Primary action buttons subtly pull toward the cursor on hover.' },
  // Motion & transitions
  { id: 'slidingPill', group: 'motion', label: 'Sliding Glass Pill', sub: 'Active selection indicator glides smoothly between items.' },
  { id: 'shimmerButtons', group: 'motion', label: 'Liquid Shimmer Buttons', sub: 'A diagonal light sheen sweeps across primary action buttons.' },
  { id: 'staggerCascade', group: 'motion', label: 'Staggered Card Cascade', sub: 'Cards in Overview, Benchmarks, and Settings enter sequentially.' },
  { id: 'liveRunningPulse', group: 'motion', label: 'Live Running Pulse', sub: 'Workspace glows with a subtle live pulse during auto-play.' },
  { id: 'textScramble', group: 'motion', label: 'Title Cipher Decode', sub: 'Step titles briefly scramble like decoding text before settling.' },
  { id: 'smoothSwitch', group: 'motion', label: 'Smooth Section Transitions', sub: 'Gentle fade + zoom transitions when switching views and steps.' },
  { id: 'successBurst', group: 'motion', label: 'Success Glow Burst', sub: 'Glow wave and confirmation pulse when encryption or decryption finishes.' },
];

export function loadFx(): FxConfig {
  try {
    const raw = localStorage.getItem('cts-fx');
    if (!raw) return { ...DEFAULT_FX };
    const parsed = JSON.parse(raw) as Partial<FxConfig>;
    const out: FxConfig = { ...DEFAULT_FX };
    (Object.keys(DEFAULT_FX) as FxId[]).forEach((k) => {
      if (typeof parsed[k] === 'boolean') out[k] = parsed[k]!;
    });
    return out;
  } catch {
    return { ...DEFAULT_FX };
  }
}

const GLYPHS = '010101abcdef0123456789';
const SCRAMBLE_CHARS = '01ABCDEF#$*+=?';

/** Attaches global mouse/pointer handlers and toggles data-fx-* attributes on <html>. */
export function useEffectsHost(fx: FxConfig, reduce: boolean) {
  const fxRef = useRef(fx);
  fxRef.current = fx;
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;

  // Keep <html> attributes synced for pure-CSS effects
  useEffect(() => {
    const root = document.documentElement;
    (Object.keys(DEFAULT_FX) as FxId[]).forEach((k) => {
      root.dataset[`fx_${k}`] = fx[k] && !reduce ? '1' : '0';
    });
  }, [fx, reduce]);

  // Pointer listeners + lightweight overlay for cipher trail & click pulse
  useEffect(() => {
    const overlay = document.createElement('div');
    overlay.className = 'fx-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);

    const root = document.documentElement;
    let lastPanel: HTMLElement | null = null;
    let lastTilt: HTMLElement | null = null;
    let lastMag: HTMLElement | null = null;
    let lastTrailAt = 0;
    let trailCount = 0;
    let lastPx = -999;
    let lastPy = -999;
    let raf = 0;
    let pendingMove: PointerEvent | null = null;

    const clearTilt = () => {
      if (lastTilt) {
        lastTilt.style.removeProperty('--tilt-rx');
        lastTilt.style.removeProperty('--tilt-ry');
        lastTilt = null;
      }
    };
    const clearMag = () => {
      if (lastMag) {
        lastMag.style.removeProperty('--mag-x');
        lastMag.style.removeProperty('--mag-y');
        lastMag = null;
      }
    };
    const clearPanel = () => {
      if (lastPanel) {
        lastPanel.style.setProperty('--pa', '0');
        lastPanel = null;
      }
    };

    const spawnTrail = (x: number, y: number) => {
      const now = performance.now();
      if (now - lastTrailAt < 38 || trailCount >= 18) return;
      if (Math.hypot(x - lastPx, y - lastPy) < 14) return;
      lastTrailAt = now;
      lastPx = x;
      lastPy = y;
      trailCount++;
      const el = document.createElement('span');
      el.className = 'fx-trail-glyph';
      el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      el.style.left = `${x + (Math.random() * 14 - 7)}px`;
      el.style.top = `${y + (Math.random() * 14 - 7)}px`;
      overlay.appendChild(el);
      window.setTimeout(() => {
        el.remove();
        trailCount = Math.max(0, trailCount - 1);
      }, 420);
    };

    const spawnPulse = (x: number, y: number) => {
      const ring = document.createElement('span');
      ring.className = 'fx-click-ring';
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      overlay.appendChild(ring);
      window.setTimeout(() => ring.remove(), 420);
    };

    const processMove = (e: PointerEvent) => {
      if (reduceRef.current || e.pointerType === 'touch') return;
      const cur = fxRef.current;
      const x = e.clientX;
      const y = e.clientY;
      const target = e.target as HTMLElement | null;

      // Grid Spotlight
      if (cur.gridSpotlight) {
        root.style.setProperty('--gx', `${x}px`);
        root.style.setProperty('--gy', `${y}px`);
        root.style.setProperty('--ga', '1');
      } else {
        root.style.setProperty('--ga', '0');
      }

      // Spotlight Border Glow on .panel
      if (cur.spotlightBorder && target) {
        const panel = target.closest('.panel') as HTMLElement | null;
        if (panel !== lastPanel) {
          clearPanel();
          lastPanel = panel;
        }
        if (panel) {
          const r = panel.getBoundingClientRect();
          panel.style.setProperty('--px', `${x - r.left}px`);
          panel.style.setProperty('--py', `${y - r.top}px`);
          panel.style.setProperty('--pa', '1');
        }
      } else {
        clearPanel();
      }

      // Subtle 3D Tilt on .fx-tilt
      if (cur.tilt3d && target) {
        const card = target.closest('.fx-tilt') as HTMLElement | null;
        if (card !== lastTilt) {
          clearTilt();
          lastTilt = card;
        }
        if (card) {
          const r = card.getBoundingClientRect();
          const dx = (x - (r.left + r.width / 2)) / Math.max(1, r.width / 2);
          const dy = (y - (r.top + r.height / 2)) / Math.max(1, r.height / 2);
          card.style.setProperty('--tilt-ry', `${(dx * 5).toFixed(2)}deg`);
          card.style.setProperty('--tilt-rx', `${(-dy * 5).toFixed(2)}deg`);
        }
      } else {
        clearTilt();
      }

      // Magnetic Buttons on .fx-mag
      if (cur.magneticButtons && target) {
        const btn = target.closest('.fx-mag') as HTMLElement | null;
        if (btn !== lastMag) {
          clearMag();
          lastMag = btn;
        }
        if (btn && !(btn as HTMLButtonElement).disabled) {
          const r = btn.getBoundingClientRect();
          const dx = (x - (r.left + r.width / 2)) / Math.max(1, r.width / 2);
          const dy = (y - (r.top + r.height / 2)) / Math.max(1, r.height / 2);
          btn.style.setProperty('--mag-x', `${(dx * 4).toFixed(2)}px`);
          btn.style.setProperty('--mag-y', `${(dy * 3).toFixed(2)}px`);
        }
      } else {
        clearMag();
      }

      // Cipher Trail
      if (cur.cipherTrail) {
        spawnTrail(x, y);
      }
    };

    const onMove = (e: PointerEvent) => {
      pendingMove = e;
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          if (pendingMove) {
            processMove(pendingMove);
            pendingMove = null;
          }
        });
      }
    };

    const onDown = (e: PointerEvent) => {
      if (reduceRef.current || !fxRef.current.clickPulse) return;
      spawnPulse(e.clientX, e.clientY);
    };

    const onLeave = () => {
      root.style.setProperty('--ga', '0');
      clearPanel();
      clearTilt();
      clearMag();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave);
      clearPanel();
      clearTilt();
      clearMag();
      overlay.remove();
    };
  }, []);
}

/** Briefly scrambles a heading like decoding ciphertext when `text` changes. */
export function useCipherText(text: string, enabled: boolean, ms = 320): string {
  const [out, setOut] = useState(text);
  const prevRef = useRef(text);

  useEffect(() => {
    if (!enabled || prevRef.current === text) {
      prevRef.current = text;
      setOut(text);
      return;
    }
    prevRef.current = text;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const p = (performance.now() - t0) / ms;
      if (p >= 1) {
        setOut(text);
        return;
      }
      const locked = Math.floor(p * text.length);
      let s = text.slice(0, locked);
      for (let i = locked; i < text.length; i++) {
        const ch = text[i];
        s += ch === ' ' || ch === '—' || ch === '·' ? ch : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
      }
      setOut(s);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [text, enabled, ms]);

  return out;
}

/** Measures the active child button inside a container for a smooth sliding pill indicator. */
export function useSlidingPill(
  containerRef: React.RefObject<HTMLElement | null>,
  activeKey: string | number | null,
  enabled: boolean,
) {
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number; ready: boolean }>({
    x: 0, y: 0, w: 0, h: 0, ready: false,
  });

  useEffect(() => {
    if (!enabled) { setRect((r) => (r.ready ? { ...r, ready: false } : r)); return; }
    const box = containerRef.current;
    if (!box) return;
    const measure = () => {
      const active = box.querySelector('[data-pill-active="1"]') as HTMLElement | null;
      if (!active) { setRect((r) => (r.ready ? { ...r, ready: false } : r)); return; }
      setRect({
        x: active.offsetLeft,
        y: active.offsetTop,
        w: active.offsetWidth,
        h: active.offsetHeight,
        ready: true,
      });
    };
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [containerRef, activeKey, enabled]);

  return rect;
}
