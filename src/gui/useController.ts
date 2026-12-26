import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALGORITHMS, getAlgo } from '../algorithms';
import type { AlgoId, AlgoRun, AlgoStep, CipherMode } from '../algorithms';
import { parseHex, utf8 } from '../algorithms/bits';
import { play, setMuted as setSoundMuted } from './sound';
import { THEMES } from './themes';
import type { Lang } from './i18n';
import { DEFAULT_FX, loadFx, type FxConfig, type FxId } from './effects';

export type Section = 'algo' | 'keygen' | 'bench' | 'settings';
export type InputMode = 'text' | 'hex';
export type PanelId = 'sidebar' | 'topbar' | 'workspace' | 'theory' | 'output';
export interface PanelConfig { scale: number; visible: boolean }
export type LayoutConfig = Record<PanelId, PanelConfig>;

export const DEFAULT_LAYOUT: LayoutConfig = {
  sidebar: { scale: 1, visible: true },
  topbar: { scale: 1, visible: true },
  workspace: { scale: 1, visible: true },
  theory: { scale: 1, visible: true },
  output: { scale: 1, visible: true },
};

function loadLayout(): LayoutConfig {
  try {
    const raw = localStorage.getItem('cts-layout');
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<LayoutConfig>;
    const out: LayoutConfig = { ...DEFAULT_LAYOUT };
    (Object.keys(DEFAULT_LAYOUT) as PanelId[]).forEach((k) => {
      const p = parsed[k];
      if (p && typeof p.scale === 'number' && typeof p.visible === 'boolean') {
        out[k] = { scale: Math.min(1.3, Math.max(0.7, p.scale)), visible: p.visible };
      }
    });
    return out;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export interface Pos { step: number; frame: number }

export const toBytes = (s: string, mode: InputMode): number[] => (mode === 'hex' ? parseHex(s) : utf8(s));

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v);
  useEffect(() => {
    const id = setTimeout(() => setD(v), ms);
    return () => clearTimeout(id);
  }, [v, ms]);
  return d;
}

const DEFAULT_KEYS: Record<AlgoId, string> = Object.fromEntries(ALGORITHMS.map((a) => [a.id, a.defaultKey])) as Record<AlgoId, string>;

export function useController() {
  const [algoId, setAlgoId] = useState<AlgoId>('des');
  const [section, setSection] = useState<Section>('algo');
  const [plain, setPlain] = useState('Hello123');
  const [keys, setKeys] = useState<Record<AlgoId, string>>(DEFAULT_KEYS);
  const [plainMode, setPlainMode] = useState<InputMode>('text');
  const [keyMode, setKeyMode] = useState<InputMode>('text');
  const [cipherMode, setCipherModeState] = useState<CipherMode>('encrypt');
  const [speed, setSpeed] = useState(1);
  const [theme, setTheme] = useState('cyan');
  const [muted, setMutedState] = useState(false);
  const [reduce, setReduce] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  );
  const [instantMode, setInstantMode] = useState(false);
  const [lang, setLangState] = useState<Lang>(() => {
    try { return localStorage.getItem('cts-theory-lang') === 'ar' ? 'ar' : 'en'; } catch { return 'en'; }
  });
  const [layout, setLayout] = useState<LayoutConfig>(loadLayout);
  const [fx, setFxState] = useState<FxConfig>(loadFx);
  const [rawPos, setPos] = useState<Pos | null>(null);
  const [playing, setPlaying] = useState(false);
  const [flash, setFlash] = useState(0);

  const algo = getAlgo(algoId);
  const key = keys[algoId];
  const effKeyMode: InputMode = algo.keyMode === 'text' ? 'text' : keyMode;
  const effCipherMode: CipherMode = algo.supportsDecrypt ? cipherMode : 'encrypt';

  const plainBytes = useMemo(() => toBytes(plain, plainMode), [plain, plainMode]);
  const keyBytes = useMemo(() => toBytes(key, effKeyMode), [key, effKeyMode]);

  const dPlain = useDebounced(plain, 170);
  const dKey = useDebounced(key, 170);
  const run: AlgoRun = useMemo(
    () => algo.run(toBytes(dPlain, plainMode), toBytes(dKey, effKeyMode), dKey, effCipherMode),
    [algo, dPlain, dKey, plainMode, effKeyMode, effCipherMode],
  );

  /* a position that belongs to a previous run (algorithm switched) is treated as 'not started' */
  const pos: Pos | null = rawPos && rawPos.step < run.steps.length && rawPos.frame < run.steps[rawPos.step].frames ? rawPos : null;

  const last: Pos = useMemo(() => ({ step: run.steps.length - 1, frame: run.steps[run.steps.length - 1].frames - 1 }), [run]);
  const instantRef = useRef(instantMode);
  instantRef.current = instantMode;

  /* the run changed (inputs / algorithm) → reset, or re-run instantly in Instant Mode */
  useEffect(() => {
    setPlaying(false);
    if (instantRef.current) { setPos(last); setFlash((f) => f + 1); } else setPos(null);
  }, [run, last]);

  useEffect(() => { setSoundMuted(muted); }, [muted]);
  useEffect(() => {
    try { localStorage.setItem('cts-theory-lang', lang); } catch { /* ignore */ }
    document.documentElement.lang = 'en';
  }, [lang]);
  useEffect(() => {
    try { localStorage.setItem('cts-layout', JSON.stringify(layout)); } catch { /* ignore */ }
  }, [layout]);
  useEffect(() => {
    try { localStorage.setItem('cts-fx', JSON.stringify(fx)); } catch { /* ignore */ }
  }, [fx]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { document.documentElement.dataset.reduce = reduce ? '1' : '0'; }, [reduce]);

  const atEnd = (p: Pos | null) => !!p && p.step === last.step && p.frame === last.frame;
  const started = pos !== null;
  const finished = atEnd(pos);

  /* ------------------------------ navigation ------------------------------ */
  const scrollToWorkspace = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        const el = document.getElementById('step-visualizer') ?? document.querySelector('main');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, []);

  const advance = useCallback(() => {
    setPos((p) => {
      if (!p) return { step: 0, frame: 0 };
      const s = run.steps[p.step];
      if (p.frame < s.frames - 1) return { step: p.step, frame: p.frame + 1 };
      if (p.step < run.steps.length - 1) return { step: p.step + 1, frame: 0 };
      return p;
    });
  }, [run]);

  const instant = useCallback(() => {
    setSection('algo');
    setPlaying(false);
    setPos(last);
    setFlash((f) => f + 1);
    play('done');
    scrollToWorkspace();
  }, [last, scrollToWorkspace]);

  const start = useCallback(() => {
    setSection('algo');
    if (instantRef.current) { instant(); return; }
    play('click');
    setPos((p) => (!p || (p.step === last.step && p.frame === last.frame) ? { step: 0, frame: 0 } : p));
    setPlaying(true);
    scrollToWorkspace();
  }, [instant, last, scrollToWorkspace]);

  const pause = useCallback(() => setPlaying(false), []);
  const next = useCallback(() => {
    setSection('algo');
    setPlaying(false);
    if (instantRef.current) { instant(); return; }
    if (!pos) scrollToWorkspace();
    advance();
  }, [advance, instant, pos, scrollToWorkspace]);
  const back = useCallback(() => {
    setPlaying(false);
    setPos((p) => {
      if (!p) return p;
      if (p.frame > 0) return { step: p.step, frame: p.frame - 1 };
      if (p.step > 0) return { step: p.step - 1, frame: run.steps[p.step - 1].frames - 1 };
      return p;
    });
  }, [run]);
  const skip = useCallback(() => {
    setSection('algo');
    setPlaying(false);
    setPos((p) => {
      if (!p) return { step: 0, frame: 0 };
      if (p.step < run.steps.length - 1) return { step: p.step + 1, frame: 0 };
      return last;
    });
  }, [run, last]);
  const reset = useCallback(() => { setPlaying(false); setPos(null); play('click'); }, []);
  const jumpToPhase = useCallback((phase: number) => {
    const idx = run.steps.findIndex((s) => s.phase === phase);
    if (idx >= 0) { setSection('algo'); setPlaying(false); setPos({ step: idx, frame: 0 }); play('click'); }
  }, [run]);

  /* ------------------------------ auto-play ------------------------------ */
  useEffect(() => {
    if (!playing || !pos) return;
    if (atEnd(pos)) { setPlaying(false); return; }
    const s = run.steps[pos.step];
    const id = setTimeout(advance, Math.max(16, s.frameMs / speed));
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, pos, speed, run, advance]);

  /* ------------------------------ sound on progress ------------------------------ */
  const prevPos = useRef<Pos | null>(null);
  useEffect(() => {
    const p = pos;
    const before = prevPos.current;
    prevPos.current = p;
    if (!p || (before && before.step === p.step && before.frame === p.frame)) return;
    const s: AlgoStep = run.steps[p.step];
    if (p.step === last.step && p.frame === last.frame && !instantRef.current) play('done');
    else if (p.frame === 0) play(s.sound === 'swap' ? 'swap' : 'step');
    else if (s.sound === 'tick') play('tick');
  }, [pos, run, last]);

  /* ------------------------------ keyboard ------------------------------ */
  const act = useRef({ next, start, pause, playing });
  act.current = { next, start, pause, playing };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); act.current.next(); }
      else if (e.key === ' ') { e.preventDefault(); if (act.current.playing) act.current.pause(); else act.current.start(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ------------------------------ setters ------------------------------ */
  const setKey = useCallback((v: string) => setKeys((k) => ({ ...k, [algoId]: v })), [algoId]);
  const selectAlgo = useCallback((id: AlgoId) => {
    setAlgoId(id); setSection('algo'); setPlaying(false); play('click'); scrollToWorkspace();
  }, [scrollToWorkspace]);
  const applyKey = useCallback((id: AlgoId, value: string, mode: InputMode) => {
    setAlgoId(id);
    setKeys((k) => ({ ...k, [id]: value }));
    setKeyMode(mode);
    setSection('algo');
    play('click');
  }, []);
  const toggleMute = useCallback(() => { setMutedState((m) => { if (m) setTimeout(() => play('click'), 20); return !m; }); }, []);
  const setLang = useCallback((l: Lang) => { setLangState(l); play('click'); }, []);
  const toggleLang = useCallback(() => { setLangState((l) => (l === 'ar' ? 'en' : 'ar')); play('click'); }, []);
  const setCipherMode = useCallback((m: CipherMode) => { setCipherModeState(m); play('click'); }, []);
  const flipWithOutput = useCallback(() => {
    const outHex = run.result.hex;
    if (!outHex) return;
    setPlainMode('hex');
    setPlain(outHex);
    setCipherModeState((m) => (m === 'encrypt' ? 'decrypt' : 'encrypt'));
    play('swap');
  }, [run]);
  const setPanelScale = useCallback((id: PanelId, scale: number) => {
    const clamped = Math.min(1.3, Math.max(0.7, Math.round(scale * 20) / 20));
    setLayout((prev) => ({ ...prev, [id]: { ...prev[id], scale: clamped } }));
  }, []);
  const setPanelVisible = useCallback((id: PanelId, visible: boolean) => {
    setLayout((prev) => ({ ...prev, [id]: { ...prev[id], visible } }));
    play('click');
  }, []);
  const resetLayout = useCallback(() => {
    setLayout(DEFAULT_LAYOUT);
    play('click');
  }, []);
  const setFx = useCallback((id: FxId, enabled: boolean) => {
    setFxState((prev) => ({ ...prev, [id]: enabled }));
    play('click');
  }, []);
  const setAllFx = useCallback((enabled: boolean) => {
    const next = {} as FxConfig;
    (Object.keys(DEFAULT_FX) as FxId[]).forEach((k) => { next[k] = enabled; });
    setFxState(next);
    play('click');
  }, []);
  const resetFx = useCallback(() => {
    setFxState({ ...DEFAULT_FX });
    play('click');
  }, []);

  const changeTheme = useCallback((id: string, x: number, y: number) => {
    if (id === theme) return;
    const def = THEMES.find((t) => t.id === id);
    if (!def) return;
    play('theme');

    const root = document.documentElement;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (reduce) {
      root.dataset.theme = id;
      setTheme(id);
      return;
    }

    if (typeof doc.startViewTransition === 'function') {
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      const transition = doc.startViewTransition(() => {
        root.dataset.theme = id;
        setTheme(id);
      });
      transition.ready.then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 550,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      }).catch(() => { /* ignore aborted transitions */ });
      return;
    }

    // Fallback for browsers without View Transitions API: smooth cross-fade
    root.classList.add('theming');
    root.dataset.theme = id;
    setTheme(id);
    setTimeout(() => root.classList.remove('theming'), 450);
  }, [theme, reduce]);

  const cur: Pos = pos ?? { step: 0, frame: 0 };
  const step = run.steps[Math.min(cur.step, run.steps.length - 1)];
  const progress = pos ? (pos.step + (pos.frame + 1) / run.steps[pos.step].frames) / run.steps.length : 0;

  /* --------------------------- timeline scrubber --------------------------- */
  const totalFrames = useMemo(() => run.steps.reduce((a, s) => a + s.frames, 0), [run]);
  const cursor = useMemo(() => {
    if (!pos) return 0;
    let n = 0;
    for (let i = 0; i < pos.step; i++) n += run.steps[i].frames;
    return n + pos.frame;
  }, [pos, run]);
  const setCursor = useCallback((n: number) => {
    setPlaying(false);
    setSection('algo');
    let acc = 0;
    for (let i = 0; i < run.steps.length; i++) {
      const f = run.steps[i].frames;
      if (n < acc + f) { setPos({ step: i, frame: Math.max(0, n - acc) }); return; }
      acc += f;
    }
    setPos(last);
  }, [run, last]);


  return {
    algoId, algo, selectAlgo, section, setSection,
    plain, setPlain, key, setKey, plainMode, setPlainMode, keyMode: effKeyMode, setKeyMode, plainBytes, keyBytes,
    run, pos, cur, step, started, finished, playing, progress, flash, totalFrames, cursor, setCursor, scrollToWorkspace,
    speed, setSpeed, theme, changeTheme, muted, toggleMute, reduce, setReduce, instantMode, setInstantMode,
    lang, setLang, toggleLang,
    cipherMode: effCipherMode, setCipherMode, flipWithOutput,
    layout, setPanelScale, setPanelVisible, resetLayout,
    fx, setFx, setAllFx, resetFx,
    start, pause, next, back, skip, reset, instant, jumpToPhase, applyKey,
  };
}

export type Controller = ReturnType<typeof useController>;
