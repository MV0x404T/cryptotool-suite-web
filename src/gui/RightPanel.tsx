import { useEffect, useRef, useState } from 'react';
import { cn, useHover } from './context';
import { STR, useLang } from './i18n';
import { noteEn, theoryEn } from './i18n-theory';
import { useCipherText } from './effects';
import { Icon } from './Icon';
import { play } from './sound';
import type { Controller } from './useController';

const HEX = '0123456789abcdef';

/** Scrambles the text for ~1s whenever `trigger` changes (Instant Mode), then settles. */
function useScramble(target: string, trigger: number, charset: string, ms = 1000) {
  const [txt, setTxt] = useState(target);
  const seen = useRef(trigger);
  useEffect(() => {
    if (seen.current === trigger) { setTxt(target); return; }
    seen.current = trigger;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const p = (performance.now() - t0) / ms;
      if (p >= 1) { setTxt(target); return; }
      const k = Math.floor(p * target.length);
      let s = target.slice(0, k);
      for (let i = k; i < target.length; i++) s += charset[Math.floor(Math.random() * charset.length)];
      setTxt(s);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [target, trigger, charset, ms]);
  return txt;
}

export function RightPanel({ c }: { c: Controller }) {
  const hov = useHover();
  const { lang, toggleLang } = useLang();
  const str = STR.en;
  const [copied, setCopied] = useState(false);
  const s = c.step;
  const decodedTitle = useCipherText(s.title, c.fx.textScramble && !c.reduce);
  const theory = lang === 'en' ? (theoryEn(c.algoId, s) ?? s.theory) : s.theory;
  const notes = c.run.notes.map((n) => (lang === 'en' ? (noteEn(n) ?? n) : n));
  const p = s.preview;
  const frame = c.cur.frame;
  const idx = c.cur.step;

  const total = p.bin.length;
  const reveal = p.progress ? Math.min(total, (frame + 1) * p.progress) : total;
  const hexReveal = p.progress ? Math.floor(reveal / 4) : p.hex.length;
  const hexFull = p.hex.slice(0, hexReveal) + (p.progress ? '·'.repeat(Math.max(0, p.hex.length - hexReveal)) : '');
  const binFull = p.bin.slice(0, reveal) + (p.progress ? '·'.repeat(Math.max(0, total - reveal)) : '');
  const hexCap = 128;
  const binCap = 256;
  const hexTxt = useScramble(hexFull.slice(0, hexCap), c.flash, HEX);
  const binTxt = useScramble(binFull.slice(0, binCap), c.flash, '01');
  const bytes = hexTxt.match(/.{1,2}/g) ?? [];
  const isFinal = c.finished;
  const hb = hov.outBit;

  const copy = () => {
    void navigator.clipboard?.writeText(p.hex);
    play('click');
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* ---------------- theory ---------------- */}
      {c.layout.theory.visible && (
      <section className="panel panel-glow relative overflow-hidden p-4" style={{ zoom: c.layout.theory.scale }}>
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-a1 via-a2 to-a3" />
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="eyebrow !text-a1">{str.theoryTitle}</div>
          <div className="flex items-center gap-1.5">
            <button
              className="btn !gap-1 !px-1.5 !py-0.5 !text-[10px]"
              onClick={toggleLang}
              title={lang === 'ar' ? 'Translate Theory Explanation to English' : 'ترجمة الشرح النظري إلى العربية'}
              aria-label="Toggle Theory Explanation language"
            >
              <Icon name="globe" size={11} className="text-a2" />
              <span className="font-bold">{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
            <span className="mono rounded-md border border-line px-1.5 py-0.5 text-[10px] text-mute">{c.started ? str.stepOf(idx + 1, c.run.steps.length) : str.ready}</span>
          </div>
        </div>
        <div key={`${c.algoId}-${idx}`}>
          <h3 className="fade-up text-[15px] font-bold leading-snug">{decodedTitle}</h3>
          <div className="fade-up mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-a2">{c.run.phases[s.phase].label}{s.sub ? ` · ${s.sub}` : ''}</div>
          <p className={cn('fade-up mt-3 text-[13.5px] leading-[1.95] text-ink/90', lang === 'ar' && 'ar')} style={{ ['--dl' as string]: '60ms' }}>{theory}</p>
        </div>
        {c.started && s.detail && (
          <div key={`${idx}-${frame}`} dir="auto" className="fade-up mono mt-3 rounded-lg border border-a1/30 bg-a1/10 px-3 py-2 text-[12px] leading-5 text-a1">
            {s.detail(frame)}
          </div>
        )}
        {notes.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-line pt-3">
            {notes.map((n) => <li key={n} className={cn('text-[12px] leading-5 text-a4', lang === 'ar' && 'ar')}>⚠ {n}</li>)}
          </ul>
        )}
      </section>
      )}

      {/* ---------------- live output ---------------- */}
      {c.layout.output.visible && (
      <section key={isFinal ? `final-${idx}-${c.flash}` : 'live'} className={cn('panel panel-glow relative overflow-hidden p-4 transition-shadow', isFinal && 'fx-success-burst shadow-[0_0_30px_-8px_var(--a3)]')} style={{ zoom: c.layout.output.scale }}>
        {c.flash > 0 && <div key={c.flash} className="scanline" />}
        {isFinal && <div key={idx} className="reveal-wipe" />}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="eyebrow !text-a3">{str.outputTitle}</div>
          <button className="btn !px-2 !py-1 !text-[10.5px]" onClick={copy} title="Copy hex">
            <Icon name={copied ? 'check' : 'copy'} size={12} />{copied ? str.copied : str.copy}
          </button>
        </div>
        <div key={p.label} className="fade-up mb-2 flex items-center gap-2 text-[11.5px] font-semibold text-ink/90">
          <span className={cn('h-2 w-2 rounded-full', isFinal ? 'bg-a3 shadow-[0_0_8px_var(--a3)]' : 'bg-a4 animate-pulse')} />
          {isFinal ? (c.cipherMode === 'decrypt' ? 'Plaintext ready' : str.ciphertextReady) : p.label}
        </div>

        <div className="eyebrow mb-1">{str.hex}</div>
        <div className={cn('mono flex flex-wrap rounded-lg border bg-bg/60 p-2.5 text-[13px] leading-6 transition-colors', isFinal ? 'border-a3/50 text-a3' : 'border-line text-a1')}>
          {bytes.length === 0 && <span className="text-mute">(empty)</span>}
          {bytes.map((b, i) => (
            <span
              key={i}
              className={cn('hb cursor-crosshair px-[2px]', hb !== null && Math.floor(hb / 8) === i && 'hl', i % 4 === 3 && 'mr-1.5')}
              onMouseEnter={() => hov.setOutBit(i * 8)} onMouseLeave={() => hov.setOutBit(null)}
            >{b}</span>
          ))}
          {p.hex.length > hexCap && <span className="text-mute">…(+{(p.hex.length - hexCap) / 2} bytes)</span>}
        </div>

        <div className="eyebrow mb-1 mt-3 flex justify-between"><span>{str.binary}</span><span className="mono normal-case tracking-normal">{total} {str.bits}</span></div>
        <div className="mono max-h-[170px] overflow-y-auto rounded-lg border border-line bg-bg/60 p-2.5 text-[11.5px] leading-[1.45rem]">
          {Array.from({ length: Math.ceil(binTxt.length / 8) }, (_, g) => (
            <span key={g} className="mr-2 inline-block whitespace-nowrap">
              {binTxt.slice(g * 8, g * 8 + 8).split('').map((bit, k) => {
                const bi = g * 8 + k;
                return (
                  <span
                    key={k}
                    className={cn('hb cursor-crosshair', bit === '1' ? 'text-a5' : bit === '0' ? 'text-mute' : 'text-line', hb === bi && 'hl')}
                    onMouseEnter={() => hov.setOutBit(bi)} onMouseLeave={() => hov.setOutBit(null)}
                  >{bit}</span>
                );
              })}
            </span>
          ))}
          {p.bin.length > binCap && <span className="text-mute">… (+{p.bin.length - binCap} bits)</span>}
        </div>

        <div className="mt-2.5 min-h-[20px] text-[11.5px] leading-5 text-a4">
          {hb !== null ? <span dir="auto" className="mono">◉ {p.origin ? p.origin(hb) : `bit ${hb + 1} (byte ${Math.floor(hb / 8) + 1})`}</span> : <span className="text-mute">{str.hoverHint}</span>}
        </div>
      </section>
      )}
    </div>
  );
}
