import { useState } from 'react';
import type { FinalView, OverviewView } from '../../algorithms/types';
import { cn, useHover } from '../context';
import { STR } from '../i18n';
import { FlowChart } from '../viz/FlowChart';
import { play } from '../sound';
import { Icon } from '../Icon';

export function OverviewPanel({ view, started }: { view: OverviewView; started: boolean }) {
  const s = STR.en;
  return (
    <div className="space-y-4">
      <div className="panel panel-glow p-3">
        <FlowChart nodes={view.nodes} edges={view.edges} height={view.height} width={view.width} />
      </div>
      <div className="fx-cascade grid gap-3 md:grid-cols-2">
        {view.info.map((i, k) => (
          <div key={i.label} className="panel fade-up p-3" style={{ ['--dl' as string]: `${k * 90}ms` }}>
            <div className="eyebrow mb-1">{i.label}</div>
            <div className="mono break-all text-[13px] text-a1">{i.value}</div>
          </div>
        ))}
      </div>
      {!started && (
        <p className="fade-up text-center text-sm text-mute" style={{ ['--dl' as string]: '300ms' }}>
          {s.overviewHint}
        </p>
      )}
    </div>
  );
}

export function FinalPanel({ view }: { view: FinalView }) {
  const hov = useHover();
  const s = STR.en;
  const [copied, setCopied] = useState(false);
  const bytes = view.hex.match(/../g) ?? [];
  const hb = hov.outBit === null ? -1 : Math.floor(hov.outBit / 8);
  const copy = () => {
    void navigator.clipboard?.writeText(view.hex);
    play('click');
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <div className="space-y-4">
      <div className="panel panel-glow relative overflow-hidden p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="eyebrow">{view.label}</div>
          <button className="btn !py-1.5 !text-[11px]" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={12} />{copied ? s.copied : s.copyHex}</button>
        </div>
        <div className="mono flex flex-wrap gap-y-1.5 text-xl font-semibold sm:text-2xl">
          {bytes.length === 0 && <span className="text-mute">{s.empty}</span>}
          {bytes.map((b, i) => (
            <span
              key={i}
              className={cn('hb pop cursor-crosshair px-[3px] text-a1 glow-text', hb === i && 'hl', i % 4 === 3 && 'mr-2.5')}
              style={{ ['--dl' as string]: `${Math.min(i * 28, 900)}ms` }}
              onMouseEnter={() => hov.setOutBit(i * 8)}
              onMouseLeave={() => hov.setOutBit(null)}
            >
              {b}
            </span>
          ))}
        </div>
        {view.text && <div className="mono mt-3 text-sm text-a3">“{view.text}”</div>}
      </div>

      <div className="panel p-4">
        <div className="eyebrow mb-2">{s.binary}</div>
        <div className="mono flex flex-wrap gap-x-3 gap-y-1 text-[12px] leading-5">
          {bytes.slice(0, 64).map((_, i) => (
            <span key={i} className="whitespace-nowrap">
              {view.bin.slice(i * 8, i * 8 + 8).split('').map((bit, k) => (
                <span
                  key={k}
                  className={cn('hb cursor-crosshair', bit === '1' ? 'text-a5' : 'text-mute', hov.outBit === i * 8 + k && 'hl')}
                  onMouseEnter={() => hov.setOutBit(i * 8 + k)}
                  onMouseLeave={() => hov.setOutBit(null)}
                >{bit}</span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="fx-cascade grid gap-3 md:grid-cols-2">
        {view.base64 && (
          <div className="panel p-3">
            <div className="eyebrow mb-1">{s.base64}</div>
            <div className="mono break-all text-[13px] text-a2">{view.base64}</div>
          </div>
        )}
        {view.lines?.map((l) => (
          <div key={l.label} className="panel p-3">
            <div className="eyebrow mb-1">{l.label}</div>
            <div className="mono break-all text-[12.5px] text-ink/90">{l.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
