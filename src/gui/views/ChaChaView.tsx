import { useEffect, useState } from 'react';
import type { AlgoStep } from '../../algorithms/types';
import type { ChaAddView, ChaGroup, ChaQrView, ChaSerializeView, ChaStateView, ChaView, ChaXorView } from '../../algorithms/chacha20';
import { bin8, hex2, hex8, numToBits, printable } from '../../algorithms/bits';
import { cn, useAnim, useHover } from '../context';
import { RotRows } from '../viz/RotRows';
import { Card, Chip, FlipValue } from '../viz/widgets';

const GCLS: Record<ChaGroup, string> = {
  const: 'border-a2/60 bg-a2/10 text-a2',
  key: 'border-a1/60 bg-a1/10 text-a1',
  ctr: 'border-a4/60 bg-a4/10 text-a4',
  nonce: 'border-a3/60 bg-a3/10 text-a3',
};
const GNAME: Record<ChaGroup, string> = { const: 'Constants', key: 'Key (256-bit)', ctr: 'Counter', nonce: 'Nonce (96-bit)' };
const ROLE = ['border-a1 bg-a1/25 text-a1 shadow-[0_0_16px_var(--a1)]', 'border-a2 bg-a2/25 text-a2 shadow-[0_0_16px_var(--a2)]', 'border-a3 bg-a3/25 text-a3 shadow-[0_0_16px_var(--a3)]', 'border-a4 bg-a4/25 text-a4 shadow-[0_0_16px_var(--a4)]'];
const ROLENAME = ['a', 'b', 'c', 'd'];

function MatrixCell({ i, value, cls, tag, flip }: { i: number; value: string; cls: string; tag?: string; flip?: boolean }) {
  return (
    <div className={cn('relative rounded-lg border px-1 py-2 text-center transition-all duration-300 sm:px-2 sm:py-3', cls)}>
      <span className="absolute left-1.5 top-0.5 text-[8.5px] font-bold text-mute">{i}</span>
      {tag && <span className="absolute right-1.5 top-0.5 text-[10px] font-extrabold">{tag}</span>}
      <div className="mono text-[11px] font-semibold sm:text-[14px]">{flip ? <FlipValue value={value} /> : value}</div>
    </div>
  );
}

/* ------------------------------ state setup ------------------------------ */
const ORDER: ChaGroup[] = ['const', 'key', 'ctr', 'nonce'];
function StateView({ view, frame }: { view: ChaStateView; frame: number }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {ORDER.map((g, i) => (
          <span key={g} className={cn('rounded-md border px-2 py-1 text-[11px] font-bold transition-all duration-500', GCLS[g], i > frame && 'opacity-25', i === frame && 'scale-110')}>{GNAME[g]}</span>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {view.words.map((w, i) => {
          const g = view.groups[i];
          const shown = ORDER.indexOf(g) <= frame;
          return shown
            ? <div key={i} className={ORDER.indexOf(g) === frame ? 'pop' : ''}><MatrixCell i={i} value={hex8(w)} cls={GCLS[g]} /></div>
            : <MatrixCell key={i} i={i} value="········" cls="border-line text-mute/30" />;
        })}
      </div>
      <p className="mono text-center text-[11px] text-mute">
        {frame === 0 && '"expa" "nd 3" "2-by" "te k"  →  0x61707865 0x3320646e 0x79622d32 0x6b206574'}
        {frame === 1 && 'key bytes → 8 little-endian 32-bit words'}
        {frame === 2 && 'block counter = 1 (increments for every 64-byte block)'}
        {frame === 3 && 'nonce 96-bit → 3 words (must never repeat with the same key)'}
      </p>
    </div>
  );
}

/* ------------------------------ quarter round ------------------------------ */
function QrView({ view, frame }: { view: ChaQrView; frame: number }) {
  const { dur } = useAnim();
  const prevState = frame === 0 ? view.before : view.lines[frame - 1].state;
  const cur = view.lines[frame].state;
  const [disp, setDisp] = useState(prevState);
  useEffect(() => {
    setDisp(prevState);
    const id = setTimeout(() => setDisp(cur), 90);
    return () => clearTimeout(id);
  }, [prevState, cur]);
  const roleOf = (i: number) => view.idx.indexOf(i);
  const ops = view.lines[frame].ops;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={view.rtype === 'column' ? 'a1' : 'a2'}>Round {view.round}/20 · {view.rtype}</Chip>
        {[0, 1, 2, 3].map((q) => (
          <span key={q} className={cn('rounded-md border px-2 py-0.5 text-[11px] font-bold transition-all', q === view.qr ? 'border-a4 bg-a4/20 text-a4' : q < view.qr ? 'border-a3/40 text-a3' : 'border-line text-mute')}>QR {q + 1}</span>
        ))}
        <span className="mono text-[11px] text-mute">(a,b,c,d) = ({view.idx.join(', ')})</span>
        <div className="ml-auto flex gap-[3px]">
          {Array.from({ length: 20 }, (_, r) => <i key={r} className={cn('h-2 w-2 rounded-sm', r + 1 < view.round ? 'bg-a1' : r + 1 === view.round ? 'bg-a4 shadow-[0_0_8px_var(--a4)]' : 'bg-line')} />)}
        </div>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(320px,1fr)_minmax(300px,1fr)]">
        <div>
          <div className="eyebrow mb-2">State matrix 4×4 (hex)</div>
          <div className="grid grid-cols-4 gap-2">
            {disp.map((w, i) => {
              const role = roleOf(i);
              return <MatrixCell key={i} i={i} value={hex8(w)} flip tag={role >= 0 ? ROLENAME[role] : undefined} cls={role >= 0 ? ROLE[role] : 'border-line/60 text-mute/60'} />;
            })}
          </div>
        </div>
        <div key={frame} className="space-y-2">
          <div className="eyebrow">ARX line {frame + 1} / 4</div>
          {ops.map((o, k) => (
            <div key={k} className="panel fade-up p-2.5" style={{ ['--dl' as string]: `${k * dur * 1.1}ms` }}>
              <div className="mb-1 flex items-center gap-2">
                <Chip tone={o.type === 'add' ? 'a1' : o.type === 'xor' ? 'a5' : 'a4'}>{o.type === 'add' ? 'ADD' : o.type === 'xor' ? 'XOR' : 'ROTATE'}</Chip>
                <span className="mono text-[13px] font-bold text-ink">{o.text}</span>
              </div>
              <div className="mono break-all text-[11.5px] text-mute">
                {o.type === 'rot'
                  ? <>ROTL({hex8(o.before)}, {o.n}) = <span className="text-a4">{hex8(o.after)}</span></>
                  : <>{hex8(o.before)} {o.type === 'add' ? '+' : '⊕'} {hex8(o.operand)} = <span className="text-a3">{hex8(o.after)}</span>{o.type === 'add' ? '  (mod 2³²)' : ''}</>}
              </div>
              {o.type === 'rot' && <RotRows key={`${view.round}-${view.qr}-${frame}`} bits={numToBits(o.before, 32)} shift={o.n} pitch={15} width={520} labelIn={`${ROLENAME[o.t]} = ${hex8(o.before)}`} labelOut={`${ROLENAME[o.t]} <<< ${o.n} = ${hex8(o.after)}`} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ add / serialize / xor ------------------------------ */
function MiniMatrix({ title, words, tone }: { title: string; words: number[]; tone: string }) {
  return (
    <div>
      <div className="eyebrow mb-1.5">{title}</div>
      <div className="grid grid-cols-4 gap-1">
        {words.map((w, i) => (
          <div key={i} className={cn('fade-up mono rounded-md border px-0.5 py-1.5 text-center text-[10px] font-semibold sm:text-[11.5px]', tone)} style={{ ['--dl' as string]: `${i * 40}ms` }}>{hex8(w)}</div>
        ))}
      </div>
    </div>
  );
}
function AddView({ view }: { view: ChaAddView }) {
  return (
    <div className="grid items-center gap-3 xl:grid-cols-[1fr_auto_1fr_auto_1fr]">
      <MiniMatrix title="After 20 rounds" words={view.work} tone="border-a1/50 bg-a1/10 text-a1" />
      <div className="text-center text-3xl font-bold text-a4">+</div>
      <MiniMatrix title="Original state" words={view.init} tone="border-a2/50 bg-a2/10 text-a2" />
      <div className="text-center text-3xl font-bold text-a4">=</div>
      <MiniMatrix title="Output state (mod 2³²)" words={view.out} tone="border-a3/60 bg-a3/15 text-a3" />
    </div>
  );
}
function SerializeView({ view }: { view: ChaSerializeView }) {
  const w0 = view.bytes.slice(0, 4).map(hex2);
  return (
    <div className="space-y-4">
      <Card title="Little-endian example: word 0" tone="a4">
        <div className="mono flex flex-wrap items-center gap-2 text-[13px]">
          <Chip tone="a2">0x{hex8(view.out[0])}</Chip><span className="text-a4">→ reverse byte order →</span>
          {w0.map((b, i) => <span key={i} className="pop"><Chip tone="a3">{b}</Chip></span>)}
        </div>
      </Card>
      <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
        {view.bytes.map((b, i) => (
          <div key={i} className={cn('fade-up mono rounded-md border py-1.5 text-center text-[12px] font-semibold', Math.floor(i / 4) % 2 ? 'border-a2/40 bg-a2/10 text-a2' : 'border-a1/40 bg-a1/10 text-a1')} style={{ ['--dl' as string]: `${i * 18}ms` }}>
            {hex2(b)}
          </div>
        ))}
      </div>
    </div>
  );
}

function XorView({ view, frame }: { view: ChaXorView; frame: number }) {
  const hov = useHover();
  const { dur } = useAnim();
  const hc = hov.outBit === null ? -1 : Math.floor(hov.outBit / 8);
  const p = view.plain[frame]; const k = view.ks[frame]; const c = view.cipher[frame];
  const row = (v: number, base: string, label: string) => (
    <div className="flex items-center gap-1.5"><span className="w-6 text-xs font-bold text-mute">{label}</span>
      {bin8(v).split('').map((b, i) => <span key={i} className={cn('mono grid h-7 w-7 place-items-center rounded-md border text-[13px] font-bold', base)}>{b}</span>)}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {view.plain.map((_, i) => (
          <div key={i} className={cn('w-[52px] overflow-hidden rounded-lg border text-center transition-all duration-300', i === frame ? 'scale-110 border-a4 shadow-[0_0_16px_var(--a4)]' : hc === i ? 'border-a4' : 'border-line', i > frame && 'opacity-30')}>
            <div className="mono bg-a5/10 py-0.5 text-[11px] text-a5">{hex2(view.plain[i])}<span className="ml-0.5 text-[9px] text-mute">{printable(view.plain[i])}</span></div>
            <div className="mono bg-a4/10 py-0.5 text-[11px] text-a4">{hex2(view.ks[i])}</div>
            <div className={cn('mono bg-a3/10 py-0.5 text-[11px] font-bold text-a3', i === frame && 'pop')}>{i <= frame ? hex2(view.cipher[i]) : '··'}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-3 text-[10px] font-bold uppercase text-mute"><span className="text-a5">row 1 plaintext</span><span className="text-a4">row 2 keystream</span><span className="text-a3">row 3 ciphertext</span></div>
      <Card title={`Byte ${frame}: P ⊕ KS = C`} tone="a4">
        <div key={frame} className="space-y-1.5">
          {row(p, 'border-a5/50 bg-a5/10 text-a5', 'P')}
          {row(k, 'border-a4/50 bg-a4/10 text-a4', 'KS')}
          <div className="ml-7 h-px w-[calc(8*2rem+7*0.375rem)] bg-a4/60" />
          <div className="flex items-center gap-1.5"><span className="w-6 text-xs font-bold text-a3">C</span>
            {bin8(c).split('').map((b, i) => (
              <span key={i} className={cn('mono pop grid h-7 w-7 place-items-center rounded-md border text-[13px] font-bold', ((p ^ k) >> (7 - i)) & 1 ? 'border-a5 bg-a5/30 text-a5' : 'border-a3 bg-a3/20 text-a3')} style={{ ['--dl' as string]: `${i * dur * 0.12}ms` }}>{b}</span>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

export function ChaChaViews({ step, frame }: { step: AlgoStep<ChaView>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'state': return <StateView view={v} frame={frame} />;
    case 'qr': return <QrView view={v} frame={frame} />;
    case 'add': return <AddView view={v} />;
    case 'serialize': return <SerializeView view={v} />;
    case 'xor': return <XorView view={v} frame={frame} />;
    default: return null;
  }
}
