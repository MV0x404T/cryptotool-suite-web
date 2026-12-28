import { useState } from 'react';
import { ALGORITHMS, aesEncryptQuick, chachaBlockQuick, desEncryptQuick, dhQuick, rc4Quick, rsaQuick, sha1Quick } from '../algorithms';
import type { AlgoId } from '../algorithms';
import { bin8, bytesToHex } from '../algorithms/bits';
import { isPrime } from '../algorithms/rsa';
import { cn } from './context';
import { STR } from './i18n';
import { Icon } from './Icon';
import { THEMES } from './themes';
import { FX_META } from './effects';
import type { Controller, PanelId } from './useController';
import { Card, Chip, FlipValue } from './viz/widgets';

const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)));
const oddParity = (b: number) => {
  const v = b & 0xfe;
  let ones = 0;
  for (let i = 1; i < 8; i++) ones += (v >> i) & 1;
  return v | (ones % 2 === 0 ? 1 : 0);
};
const randPrime = () => {
  for (;;) {
    const n = 1000 + Math.floor(Math.random() * 39000);
    if (isPrime(BigInt(n))) return n;
  }
};

const Title = ({ icon, title, sub }: { icon: string; title: string; sub: string }) => (
  <div className="mb-5 flex items-center gap-3">
    <span className="grid h-10 w-10 place-items-center rounded-xl border border-a2/50 bg-a2/10 text-a2"><Icon name={icon} size={20} /></span>
    <div><h2 className="text-xl font-extrabold tracking-tight">{title}</h2><p className="text-[12.5px] text-mute">{sub}</p></div>
  </div>
);

/* ------------------------------ key generator ------------------------------ */
interface Gen { target: AlgoId; text?: string; bytes?: number[]; note: string; n: number }

export function KeyGenerator({ c }: { c: Controller }) {
  const s = STR.en;
  const [target, setTarget] = useState<AlgoId>(c.algoId);
  const [g, setG] = useState<Gen | null>(null);
  const [count, setCount] = useState(0);

  const gen = () => {
    let out: Gen;
    if (target === 'des') out = { target, bytes: rand(8).map(oddParity), note: s.keygenNoteDes, n: count + 1 };
    else if (target === 'aes') out = { target, bytes: rand(16), note: 'A random 128-bit (16-byte) AES-128 key.', n: count + 1 };
    else if (target === 'rc4') out = { target, bytes: rand(16), note: s.keygenNoteRc4, n: count + 1 };
    else if (target === 'chacha20') out = { target, bytes: rand(32), note: s.keygenNoteChaCha, n: count + 1 };
    else if (target === 'rsa') {
      const p = randPrime();
      let q = randPrime();
      while (q === p) q = randPrime();
      out = { target, text: `${p},${q}`, note: `${s.keygenNoteRsaPre}${p * q}${s.keygenNoteRsaPost}`, n: count + 1 };
    } else if (target === 'dh') {
      const pairs: [number, number][] = [[23, 5], [29, 2], [47, 5], [59, 2], [83, 2], [107, 2], [167, 5], [227, 2], [263, 5], [383, 5], [479, 13], [503, 5]];
      const [p, g] = pairs[Math.floor(Math.random() * pairs.length)];
      out = { target, text: `${p},${g}`, note: `Public Diffie-Hellman prime p = ${p} with primitive root generator g = ${g}.`, n: count + 1 };
    } else out = { target, bytes: rand(16), note: s.keygenNoteSha1, n: count + 1 };
    setG(out);
    setCount(count + 1);
  };

  const hex = g?.bytes ? bytesToHex(g.bytes) : '';
  const bin = g?.bytes ? g.bytes.map(bin8).join(' ') : '';
  return (
    <div className="mx-auto max-w-3xl">
      <Title icon="keygen" title={s.keygenTitle} sub={s.keygenSub} />
      <div className="mb-4 flex flex-wrap gap-2">
        {ALGORITHMS.map((a) => (
          <button key={a.id} className={cn('btn', target === a.id && 'btn-on')} onClick={() => { setTarget(a.id); setG(null); }}>
            <Icon name={a.id} size={14} />{a.name}
          </button>
        ))}
      </div>
      <button className="btn btn-primary mb-5" onClick={gen}><Icon name="bolt" size={14} />{s.generateKey(target.toUpperCase())}</button>

      {g && (
        <div key={g.n} className="space-y-3">
          <Card title={g.text ? s.primesPQ : `${s.keyBits} ${g.bytes!.length * 8} ${s.bit}`} tone="a2" className="pop">
            {g.text
              ? <div className="mono text-2xl font-bold text-a1">{g.text}</div>
              : <div className="mono break-all text-[15px] font-semibold text-a1"><FlipValue value={hex.replace(/(.{2})/g, '$1 ').trim()} /></div>}
            {g.bytes && <div className="mono mt-3 break-all text-[11px] leading-5 text-mute">{bin}</div>}
          </Card>
          <p className="text-[13px] text-ink/85">{g.note}</p>
          {target !== 'sha1' && (
            <button className="btn btn-primary" onClick={() => c.applyKey(g.target, g.text ?? hex, g.text ? 'text' : 'hex')}>
              <Icon name="check" size={14} />{s.useAsKey(ALGORITHMS.find((a) => a.id === g.target)!.name)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ benchmarks ------------------------------ */
interface Res { ops: number; kbps: number }
function measure(fn: () => void, bytes: number, ms = 200): Res {
  fn();
  let n = 0;
  const t0 = performance.now();
  let dt = 0;
  do { fn(); n++; dt = performance.now() - t0; } while (dt < ms);
  return { ops: (n / dt) * 1000, kbps: (n * bytes) / 1024 / (dt / 1000) };
}

export function Benchmarks() {
  const s = STR.en;
  const [res, setRes] = useState<Partial<Record<AlgoId, Res>>>({});
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setRes({});
    const msg = rand(1024);
    const k8 = rand(8); const k16 = rand(16); const k32 = rand(32); const n12 = rand(12);
    const tests: [AlgoId, () => void, number][] = [
      ['des', () => desEncryptQuick(k8, k8), 8],
      ['aes', () => aesEncryptQuick(k16, k16), 16],
      ['sha1', () => sha1Quick(msg), 1024],
      ['rsa', () => rsaQuick(msg.slice(0, 8), '61,53'), 8],
      ['dh', () => dhQuick('23,5'), 4],
      ['rc4', () => rc4Quick(k16, msg), 1024],
      ['chacha20', () => chachaBlockQuick(k32, 1, n12), 64],
    ];
    const acc: Partial<Record<AlgoId, Res>> = {};
    for (const [id, fn, bytes] of tests) {
      await new Promise((r) => setTimeout(r, 60));
      acc[id] = measure(fn, bytes);
      setRes({ ...acc });
    }
    setRunning(false);
  };

  const max = Math.max(1, ...Object.values(res).map((r) => Math.log10(r.kbps + 1)));
  const info: Record<AlgoId, string> = { des: '8-byte block', aes: '16-byte block', sha1: '1 KB message', rsa: '8 bytes (small key)', dh: 'key exchange (small p)', rc4: '1 KB stream', chacha20: '64-byte block' };
  return (
    <div className="mx-auto max-w-3xl">
      <Title icon="bench" title={s.benchTitle} sub={s.benchSub} />
      <button className="btn btn-primary mb-5" onClick={run} disabled={running}><Icon name="bolt" size={14} />{running ? s.running : s.runBench}</button>
      <div className="fx-cascade space-y-3">
        {ALGORITHMS.map((a) => {
          const r = res[a.id];
          const w = r ? (Math.log10(r.kbps + 1) / max) * 100 : 0;
          return (
            <div key={a.id} className="panel fx-tilt p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-bold"><Icon name={a.id} size={15} className="text-a1" />{a.name}<span className="text-[10.5px] font-medium text-mute">· {info[a.id]}</span></div>
                {r ? <div className="mono text-[12px] text-a3">{Math.round(r.ops).toLocaleString('en-US')} ops/s · {r.kbps >= 1024 ? `${(r.kbps / 1024).toFixed(1)} MB/s` : `${r.kbps.toFixed(0)} KB/s`}</div> : <Chip tone="a2">{running ? '…' : s.pending}</Chip>}
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-gradient-to-r from-a1 to-a2 shadow-[0_0_12px_var(--a1)] transition-[width] duration-1000 ease-out" style={{ width: `${w}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[12px] text-mute">{s.benchNote}</p>
    </div>
  );
}

/* ------------------------------ settings ------------------------------ */
function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="panel flex w-full items-center justify-between gap-3 p-3.5 text-left transition-colors hover:border-a1/50">
      <span><span className="block text-[13.5px] font-bold">{label}</span><span className="block text-[12px] text-mute">{sub}</span></span>
      <span className={cn('relative h-6 w-11 flex-none rounded-full border transition-colors', on ? 'border-a1 bg-a1/40' : 'border-line bg-bg')}>
        <i className={cn('absolute top-[3px] h-4 w-4 rounded-full transition-all', on ? 'left-[23px] bg-a1 shadow-[0_0_10px_var(--a1)]' : 'left-[3px] bg-mute')} />
      </span>
    </button>
  );
}

const PANEL_META: { id: PanelId; label: string; sub: string }[] = [
  { id: 'sidebar', label: 'Sidebar', sub: 'Algorithms list, workflow steps, and utilities' },
  { id: 'topbar', label: 'Top Bar', sub: 'Plaintext, key input, playback and theme controls' },
  { id: 'workspace', label: 'Workspace', sub: 'Main interactive step visualizer and timeline' },
  { id: 'theory', label: 'Theory Explanation', sub: 'Step explanation card and Arabic/English toggle' },
  { id: 'output', label: 'Final Output · Live Preview', sub: 'Live hex/binary preview card' },
];

export function SettingsPanel({ c }: { c: Controller }) {
  const s = STR.en;
  return (
    <div className="mx-auto max-w-3xl">
      <Title icon="settings" title={s.settingsTitle} sub={s.settingsSub} />
      <div className="eyebrow mb-2">{s.theme} ({THEMES.length})</div>
      <div className="fx-cascade mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {THEMES.map((t) => (
          <button
            key={t.id}
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); c.changeTheme(t.id, r.left + r.width / 2, r.top + r.height / 2); }}
            className={cn('panel fx-tilt flex items-center justify-between p-3.5 text-left transition-all hover:-translate-y-0.5', c.theme === t.id && 'border-a1 shadow-[0_0_22px_-6px_var(--a1)]')}
          >
            <span className="text-[13px] font-bold">{t.name}</span>
            <span className="flex -space-x-1.5">{t.swatch.map((sw) => <i key={sw} className="h-4 w-4 rounded-full border-2 border-bg" style={{ background: sw, boxShadow: `0 0 8px ${sw}` }} />)}</span>
          </button>
        ))}
      </div>

      <div className="mb-2 flex items-center justify-between">
        <div className="eyebrow">Panels · Zoom &amp; Visibility</div>
        <button className="btn !px-2.5 !py-1 !text-[11px]" onClick={c.resetLayout}>
          <Icon name="reset" size={12} />Reset layout
        </button>
      </div>
      <div className="mb-6 space-y-2.5">
        {PANEL_META.map((p) => {
          const cfg = c.layout[p.id];
          const pct = ((cfg.scale - 0.7) / 0.6) * 100;
          return (
            <div key={p.id} className={cn('panel p-3.5 transition-opacity', !cfg.visible && 'opacity-65')}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold">{p.label}</div>
                  <div className="text-[11.5px] text-mute">{p.sub}</div>
                </div>
                <button
                  role="switch"
                  aria-checked={cfg.visible}
                  aria-label={`Toggle ${p.label} visibility`}
                  onClick={() => c.setPanelVisible(p.id, !cfg.visible)}
                  className={cn('relative h-6 w-11 flex-none rounded-full border transition-colors cursor-pointer', cfg.visible ? 'border-a1 bg-a1/40' : 'border-line bg-bg')}
                >
                  <i className={cn('absolute top-[3px] h-4 w-4 rounded-full transition-all', cfg.visible ? 'left-[23px] bg-a1 shadow-[0_0_10px_var(--a1)]' : 'left-[3px] bg-mute')} />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="eyebrow w-12 shrink-0 !text-[9.5px]">Zoom</span>
                <input
                  type="range"
                  className="spd flex-1"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={cfg.scale}
                  disabled={!cfg.visible}
                  aria-label={`${p.label} zoom`}
                  style={{ ['--p' as string]: `${pct}%` }}
                  onChange={(e) => c.setPanelScale(p.id, parseFloat(e.target.value))}
                />
                <span className="mono w-11 text-right text-[12px] font-bold text-a1">{Math.round(cfg.scale * 100)}%</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="eyebrow">Animations &amp; Mouse Effects ({FX_META.filter((f) => c.fx[f.id]).length}/{FX_META.length})</div>
        <div className="flex items-center gap-1.5">
          <button className="btn !px-2 !py-1 !text-[10.5px]" onClick={() => c.setAllFx(true)}>All On</button>
          <button className="btn !px-2 !py-1 !text-[10.5px]" onClick={() => c.setAllFx(false)}>All Off</button>
          <button className="btn !px-2 !py-1 !text-[10.5px]" onClick={c.resetFx}>
            <Icon name="reset" size={11} />Reset
          </button>
        </div>
      </div>
      <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-a2">Glass &amp; Atmosphere</div>
      <div className="fx-cascade mb-4 grid gap-2.5 sm:grid-cols-2">
        {FX_META.filter((f) => f.group === 'glass').map((f) => (
          <Toggle
            key={f.id}
            on={c.fx[f.id]}
            onChange={(v) => c.setFx(f.id, v)}
            label={f.label}
            sub={f.sub}
          />
        ))}
      </div>
      <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-a2">Mouse Effects</div>
      <div className="fx-cascade mb-4 grid gap-2.5 sm:grid-cols-2">
        {FX_META.filter((f) => f.group === 'mouse').map((f) => (
          <Toggle
            key={f.id}
            on={c.fx[f.id]}
            onChange={(v) => c.setFx(f.id, v)}
            label={f.label}
            sub={f.sub}
          />
        ))}
      </div>
      <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-a2">Motion &amp; Transitions</div>
      <div className="fx-cascade mb-6 grid gap-2.5 sm:grid-cols-2">
        {FX_META.filter((f) => f.group === 'motion').map((f) => (
          <Toggle
            key={f.id}
            on={c.fx[f.id]}
            onChange={(v) => c.setFx(f.id, v)}
            label={f.label}
            sub={f.sub}
          />
        ))}
      </div>
      {c.reduce && (
        <p className="mb-4 -mt-3 text-[11.5px] text-a4">⚠ Reduced motion is currently ON, so visual animations and mouse effects are paused automatically.</p>
      )}

      <div className="eyebrow mb-2">General</div>
      <div className="fx-cascade space-y-3">
        <Toggle on={!c.muted} onChange={() => c.toggleMute()} label={s.soundFx} sub={s.soundFxSub} />
        <Toggle on={c.instantMode} onChange={c.setInstantMode} label={s.instantMode} sub={s.instantModeSub} />
        <Toggle on={c.reduce} onChange={c.setReduce} label={s.reducedMotion} sub={s.reducedMotionSub} />
      </div>
      <div className="panel mt-3 p-3.5">
        <div className="mb-2 flex justify-between"><span className="text-[13.5px] font-bold">{s.defaultSpeed}</span><span className="mono text-a1">{c.speed}x</span></div>
        <input type="range" className="spd w-full" min={0.5} max={4} step={0.25} value={c.speed} style={{ ['--p' as string]: `${((c.speed - 0.5) / 3.5) * 100}%` }} onChange={(e) => c.setSpeed(parseFloat(e.target.value))} />
      </div>
      <p className="mt-4 text-[12px] text-mute">
        {s.shortcutsLine}
      </p>
    </div>
  );
}
