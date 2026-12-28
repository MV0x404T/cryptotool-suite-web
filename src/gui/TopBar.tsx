import { useRef } from 'react';
import { bin8, hex2 } from '../algorithms/bits';
import { deriveRsaPrimes } from '../algorithms/rsa';
import { deriveDhParams } from '../algorithms/dh';
import { cn } from './context';
import { useSlidingPill } from './effects';
import { openAlgorithmReport } from './report';
import { STR } from './i18n';
import { Icon } from './Icon';
import { THEMES } from './themes';
import type { Controller, InputMode } from './useController';

function Field({
  label, value, onChange, mode, onMode, bytes, disabled, placeholder, canHex = true, custom, id, presets, onPreset,
}: {
  label: string; value: string; onChange: (v: string) => void; mode: InputMode; onMode: (m: InputMode) => void;
  bytes: number[]; disabled?: boolean; placeholder?: string; canHex?: boolean; custom?: string[]; id: string;
  presets?: { label: string; value: string }[]; onPreset?: (v: string) => void;
}) {
  const s = STR.en;
  const fullHex = bytes.map(hex2).join(' ');
  const hex = bytes.slice(0, 40).map(hex2).join(' ') + (bytes.length > 40 ? ' …' : '');
  const bin = bytes.slice(0, 20).map(bin8).join(' ') + (bytes.length > 20 ? ' …' : '');
  return (
    <div className="min-w-0 flex-1 basis-[250px]">
      <div className="mb-1 flex items-center gap-2">
        <label htmlFor={id} className="eyebrow">{label}</label>
        {canHex && !disabled && (
          <div className="seg ml-1">
            <button className={mode === 'text' ? 'on' : ''} onClick={() => onMode('text')}>TXT</button>
            <button className={mode === 'hex' ? 'on' : ''} onClick={() => onMode('hex')}>HEX</button>
          </div>
        )}
        <span className="ml-auto text-[10px] text-mute">{disabled ? '—' : `${bytes.length} ${s.bytes}`}</span>
        {presets && !disabled && (
          <select
            className="mini-sel" value="" aria-label="Plaintext presets"
            onChange={(e) => { if (e.target.value !== '' && onPreset) onPreset(e.target.value); }}
          >
            <option value="">{s.presets}</option>
            {presets.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        )}
      </div>
      <input
        id={id} className="field" value={disabled ? '' : value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
        placeholder={disabled ? s.notUsed : placeholder} spellCheck={false} autoComplete="off"
      />
      {custom ? (
        custom.map((l, i) => (
          <div key={i} className="mono mt-1 truncate text-[10.5px] leading-4 text-a2">{l}</div>
        ))
      ) : (
        <>
          <div className="mono mt-1 flex gap-1.5 text-[10.5px] leading-4"><span className="w-7 shrink-0 font-bold text-a1">HEX</span><span className="truncate text-mute" title={fullHex}>{disabled ? '—' : hex || '—'}</span></div>
          <div className="mono flex gap-1.5 text-[10.5px] leading-4"><span className="w-7 shrink-0 font-bold text-a2">BIN</span><span className="truncate text-mute" title={bytes.map(bin8).join(' ')}>{disabled ? '—' : bin || '—'}</span></div>
        </>
      )}
    </div>
  );
}

export function TopBar({ c }: { c: Controller }) {
  const algo = c.algo;
  const s = STR.en;
  const modeSegRef = useRef<HTMLDivElement>(null);
  const modePill = useSlidingPill(modeSegRef, c.cipherMode, c.fx.slidingPill && !c.reduce && algo.supportsDecrypt);
  const pct = ((c.speed - 0.5) / 3.5) * 100;
  const nextTheme = THEMES[(THEMES.findIndex((t) => t.id === c.theme) + 1) % THEMES.length];
  const rsa = c.algoId === 'rsa' ? deriveRsaPrimes(c.key) : null;
  const dh = c.algoId === 'dh' ? deriveDhParams(c.key) : null;
  const rsaLines = rsa
    ? [`p = ${rsa.p}  ·  q = ${rsa.q}  ·  n = ${rsa.p * rsa.q}`, `φ(n) = ${(rsa.p - 1n) * (rsa.q - 1n)}${rsa.fromSeed ? `  ${s.derivedFromSeed}` : ''}`]
    : dh
      ? [`p = ${dh.p}  ·  g = ${dh.g}${dh.fromSeed ? `  ${s.derivedFromSeed}` : ''}`, `Tip: enter "a,b" (e.g. 6,15) in Plaintext for custom private keys`]
      : undefined;
  if (!c.layout.topbar.visible) return null;
  return (
    <header
      className="relative z-20 border-b border-line bg-panel/70 px-3 py-3 backdrop-blur-md sm:px-4"
      style={{ zoom: c.layout.topbar.scale }}
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <Field
          id="plain"
          label={c.cipherMode === 'decrypt' ? 'Ciphertext (input)' : s.plaintext}
          value={c.plain} onChange={c.setPlain} mode={c.plainMode} onMode={c.setPlainMode}
          bytes={c.plainBytes}
          placeholder={c.cipherMode === 'decrypt' ? 'Paste ciphertext hex to decrypt…' : s.placeholder}
          presets={c.cipherMode === 'decrypt' ? undefined : [
            { label: 'abc (classic vector)', value: 'abc' },
            { label: 'Hello123', value: 'Hello123' },
            { label: 'Attack at dawn', value: 'Attack at dawn' },
            { label: 'السلام عليكم', value: 'السلام عليكم' },
          ]}
          onPreset={(v) => { c.setPlainMode('text'); c.setPlain(v); }}
        />
        <Field
          id="key" label={algo.keyLabel} value={c.key} onChange={c.setKey} mode={c.keyMode} onMode={c.setKeyMode}
          bytes={c.keyBytes} disabled={!algo.usesKey} placeholder={algo.keyHint} canHex={algo.keyMode !== 'text'} custom={rsaLines}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {algo.supportsDecrypt && (
          <>
            <div ref={modeSegRef} className="seg relative !rounded-[.65rem] !border-line bg-bg/60 p-[2px]" role="group" aria-label="Cipher mode">
              {modePill.ready && (
                <span
                  className="fx-pill fx-pill-sm"
                  aria-hidden="true"
                  style={{
                    width: modePill.w,
                    height: modePill.h,
                    transform: `translate3d(${modePill.x}px, ${modePill.y}px, 0)`,
                  }}
                />
              )}
              <button
                data-pill-active={c.cipherMode === 'encrypt' ? '1' : undefined}
                className={cn('relative z-[1] !rounded-[.5rem] !px-2.5 !py-1.5 !text-[11px]', c.cipherMode === 'encrypt' && (modePill.ready ? '!text-a1' : 'on'))}
                onClick={() => c.setCipherMode('encrypt')}
                title="Encrypt plaintext into ciphertext"
              >Encrypt</button>
              <button
                data-pill-active={c.cipherMode === 'decrypt' ? '1' : undefined}
                className={cn('relative z-[1] !rounded-[.5rem] !px-2.5 !py-1.5 !text-[11px]', c.cipherMode === 'decrypt' && (modePill.ready ? '!text-a1' : 'on'))}
                onClick={() => c.setCipherMode('decrypt')}
                title="Decrypt ciphertext back to plaintext"
              >Decrypt</button>
            </div>
            <button
              className="btn fx-mag !px-2.5 !py-1.5 !text-[11px]"
              onClick={c.flipWithOutput}
              title="Move current output hex into the input field and switch Encrypt / Decrypt"
            >
              <Icon name="dh" size={12} />Use Output
            </button>
          </>
        )}
        <button className="btn btn-primary fx-mag" onClick={c.start} disabled={c.playing} title="Start guided auto-play (Space)">
          <Icon name="play" size={14} />{s.start}
        </button>
        <button className="btn" onClick={c.back} disabled={!c.started} title="Previous frame"><Icon name="back" size={14} /></button>
        <button className="btn" onClick={c.next} disabled={c.finished && !c.playing} title="Next Step (→)">
          <Icon name="next" size={14} />{s.nextStep}
        </button>
        <button className="btn" onClick={c.skip} disabled={c.finished} title="Skip to the next big step"><Icon name="skip" size={14} /></button>
        <button className="btn" onClick={c.pause} disabled={!c.playing}><Icon name="pause" size={14} />{s.pause}</button>
        <button className="btn" onClick={c.reset} disabled={!c.started}><Icon name="reset" size={14} />{s.reset}</button>

        <div className="mx-1 hidden h-8 w-px bg-line lg:block" />

        <div className="flex min-w-[190px] flex-1 basis-[200px] items-center gap-2.5 sm:max-w-[290px]">
          <div className="leading-tight">
            <div className="eyebrow">{s.speed}</div>
            <div className="mono text-[12px] font-bold text-a1">{c.speed.toFixed(2).replace(/\.?0+$/, '')}x</div>
          </div>
          <div className="flex-1">
            <input
              type="range" className="spd w-full" min={0.5} max={4} step={0.25} value={c.speed}
              style={{ ['--p' as string]: `${pct}%` }} onChange={(e) => c.setSpeed(parseFloat(e.target.value))} aria-label="Animation speed"
            />
            <div className="mono flex justify-between text-[9px] text-mute"><span>0.5x</span><span>1x</span><span>2x</span><span>4x</span></div>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            className="btn fx-mag"
            onClick={() =>
              openAlgorithmReport({
                algoId: c.algoId,
                algoName: algo.name,
                mode: c.cipherMode,
                supportsDecrypt: algo.supportsDecrypt,
                usesKey: algo.usesKey,
                plainInput: c.plain,
                plainBytes: c.plainBytes,
                keyInput: c.key,
                keyBytes: c.keyBytes,
                run: c.run,
                themeId: c.theme,
                themeName: THEMES.find((t) => t.id === c.theme)?.name,
              })
            }
            title={`Open full bilingual Study Guide & PDF Report for ${algo.name} in a new tab`}
          >
            <Icon name="book" size={14} className="text-a1" />
            <span>Study Guide</span>
          </button>
          <button className="btn btn-warn fx-mag" onClick={c.instant} title="Skip all steps and show the final result immediately">
            <Icon name="bolt" size={14} />{c.cipherMode === 'decrypt' ? 'Instant Decrypt' : s.instantEncrypt}
          </button>
          <button
            role="switch" aria-checked={c.instantMode} onClick={() => c.setInstantMode(!c.instantMode)}
            className={cn('btn', c.instantMode && 'btn-on')} title="Instant Mode: every action jumps directly to the result"
          >
            <span className={cn('relative h-4 w-7 rounded-full border transition-colors', c.instantMode ? 'border-a1 bg-a1/40' : 'border-line bg-bg')}>
              <i className={cn('absolute top-[2px] h-2.5 w-2.5 rounded-full transition-all', c.instantMode ? 'left-[14px] bg-a1' : 'left-[2px] bg-mute')} />
            </span>
            {s.instantMode}
          </button>
          <button
            className="btn" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); c.changeTheme(nextTheme.id, r.left + r.width / 2, r.top + r.height / 2); }}
            title={`Theme: ${THEMES.find((t) => t.id === c.theme)?.name} → next: ${nextTheme.name}`}
          >
            <Icon name="palette" size={14} />
            <span className="flex -space-x-1">
              {THEMES.find((t) => t.id === c.theme)!.swatch.map((s) => <i key={s} className="h-3 w-3 rounded-full border border-bg" style={{ background: s }} />)}
            </span>
          </button>
          <button className="btn" onClick={c.toggleMute} title={c.muted ? 'Unmute sound effects' : 'Mute sound effects'} aria-label="Toggle sound">
            <Icon name={c.muted ? 'mute' : 'sound'} size={14} className={c.muted ? 'text-a5' : 'text-a1'} />
            <span className="hidden xl:inline">{c.muted ? s.unmute : s.mute}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
