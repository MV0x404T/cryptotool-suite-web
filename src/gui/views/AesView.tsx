import type { AlgoStep } from '../../algorithms/types';
import { INV_SBOX, SBOX, gfMul } from '../../algorithms/aes';
import type {
  AesAddKeyView,
  AesKeyView,
  AesMixColView,
  AesShiftRowsView,
  AesStateLoadView,
  AesSubBytesView,
  AesView,
} from '../../algorithms/aes';
import { hex2, printable } from '../../algorithms/bits';
import { cn, useAnim } from '../context';
import { Card, Chip, FlipValue } from '../viz/widgets';

/** Renders a 4×4 AES State matrix from column-major byte array `bytes[col*4 + row]`. */
function StateGrid({
  title,
  bytes,
  tone = 'a1',
  cellClass,
  cellLabel,
  flip = false,
  dimAfter,
}: {
  title?: string;
  bytes: number[];
  tone?: 'a1' | 'a2' | 'a3' | 'a4' | 'a5';
  cellClass?: (row: number, col: number, idx: number) => string;
  cellLabel?: (row: number, col: number, idx: number) => string;
  flip?: boolean;
  dimAfter?: number;
}) {
  const baseTone = {
    a1: 'border-a1/40 bg-a1/10 text-a1',
    a2: 'border-a2/40 bg-a2/10 text-a2',
    a3: 'border-a3/40 bg-a3/10 text-a3',
    a4: 'border-a4/40 bg-a4/10 text-a4',
    a5: 'border-a5/40 bg-a5/10 text-a5',
  }[tone];

  return (
    <div className="min-w-0">
      {title && <div className="eyebrow mb-1.5">{title}</div>}
      <div className="grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2, 3].map((col) => {
            const idx = col * 4 + row;
            const b = bytes[idx] ?? 0;
            const dimmed = dimAfter !== undefined && idx > dimAfter;
            const custom = cellClass?.(row, col, idx);
            const text = cellLabel ? cellLabel(row, col, idx) : hex2(b);
            return (
              <div
                key={idx}
                title={`row ${row}, col ${col} (byte ${idx}) = 0x${hex2(b)}`}
                className={cn(
                  'mono relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 text-center text-[12px] font-bold transition-all duration-300 sm:text-[13.5px]',
                  custom ?? baseTone,
                  dimmed && 'opacity-25',
                )}
              >
                <span className="absolute left-1 top-0.5 text-[7.5px] font-medium text-mute/70">
                  {row},{col}
                </span>
                <span>{flip && !dimmed ? <FlipValue value={text} /> : text}</span>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}

/* ------------------------------ 1. Key Expansion ------------------------------ */
function WordRow({ label, bytes, active, tone }: { label: string; bytes: number[]; active: boolean; tone: string }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-all duration-300',
        active ? `${tone} scale-[1.01]` : 'border-line/70 bg-panel2/40 opacity-75',
      )}
    >
      <span className="eyebrow !text-[10px]">{label}</span>
      <div className="flex gap-1.5">
        {bytes.map((b, i) => (
          <span key={i} className="mono rounded border border-current/30 bg-bg/50 px-2 py-0.5 text-[12.5px] font-bold">
            {hex2(b)}
          </span>
        ))}
      </div>
    </div>
  );
}

function KeyExpansionView({ view, frame }: { view: AesKeyView; frame: number }) {
  if (view.round === 0 && view.initKey) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="a2">Round Key K0 (original 128-bit key)</Chip>
          <Chip tone="a1">4 words × 4 bytes = 16 bytes</Chip>
        </div>
        <div className="grid gap-4 md:grid-cols-[minmax(240px,1fr)_minmax(240px,1fr)]">
          <StateGrid title="K0 matrix (column-major)" bytes={view.initKey} tone="a2" />
          <Card title="Initial words (W0 … W3)" tone="a2">
            <div className="space-y-2">
              {[0, 1, 2, 3].map((w) => (
                <WordRow
                  key={w}
                  label={`W${w}`}
                  bytes={view.initKey!.slice(w * 4, w * 4 + 4)}
                  active
                  tone="border-a2/60 bg-a2/10 text-a2"
                />
              ))}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const tr = view.trace!;
  const baseW = tr.round * 4;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="a2">Generating K{tr.round} (W{baseW}…W{baseW + 3})</Chip>
        <div className="ml-auto flex flex-wrap gap-1">
          {view.allKeys.map((_, k) => (
            <span
              key={k}
              className={cn(
                'mono rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition-all',
                k === tr.round
                  ? 'border-a1 bg-a1/20 text-a1'
                  : k < tr.round
                    ? 'border-a3/40 bg-a3/10 text-a3'
                    : 'border-line text-mute/40',
              )}
            >
              K{k}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(300px,1.1fr)_minmax(260px,0.9fr)]">
        <Card title={`g(W${baseW - 1}) pipeline`} tone="a4">
          <div className="space-y-2">
            <WordRow label={`W${baseW - 1} (prev last)`} bytes={tr.prevLast} active={frame >= 0} tone="border-a2/50 bg-a2/10 text-a2" />
            <WordRow label="1. RotWord (≪ 1 byte)" bytes={tr.rotated} active={frame === 0} tone="border-a1 bg-a1/15 text-a1 shadow-[0_0_12px_-4px_var(--a1)]" />
            <WordRow label="2. SubWord (S-Box)" bytes={tr.subbed} active={frame === 1} tone="border-a5 bg-a5/15 text-a5 shadow-[0_0_12px_-4px_var(--a5)]" />
            <WordRow label={`3. ⊕ Rcon[${tr.round}]`} bytes={tr.afterRcon} active={frame === 2} tone="border-a4 bg-a4/15 text-a4 shadow-[0_0_12px_-4px_var(--a4)]" />
            <div className="border-t border-line/60 pt-2">
              <div className="eyebrow mb-1.5">4. Derive round key words</div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {tr.words.map((w, i) => (
                  <WordRow
                    key={i}
                    label={i === 0 ? `W${baseW} = W${baseW - 4} ⊕ g` : `W${baseW + i} = W${baseW + i - 4} ⊕ W${baseW + i - 1}`}
                    bytes={w}
                    active={frame === 3}
                    tone="border-a3 bg-a3/15 text-a3 shadow-[0_0_12px_-4px_var(--a3)]"
                  />
                ))}
              </div>
            </div>
          </div>
        </Card>

        <div className="panel flex flex-col justify-center p-4">
          <StateGrid
            title={`Round Key K${tr.round} (4×4)`}
            bytes={tr.roundKey}
            tone={frame === 3 ? 'a3' : 'a2'}
            flip={frame === 3}
          />
          <div className="mt-3 text-center text-[11px] text-mute">
            {frame === 0 && 'Rotate the 4 bytes of the previous last word left by 1 byte.'}
            {frame === 1 && 'Pass each byte through the 16×16 AES S-Box.'}
            {frame === 2 && `XOR the first byte with round constant Rcon[${tr.round}] = 0x${hex2(tr.rconWord[0])}.`}
            {frame === 3 && `Combine sequentially with the previous round key words to form K${tr.round}.`}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ 2. Load State ------------------------------ */
function LoadStateView({ view, frame }: { view: AesStateLoadView; frame: number }) {
  const f = Math.min(3, Math.max(0, frame));
  return (
    <div className="space-y-4">
      <Card title={view.label} tone="a1">
        <div className="flex flex-wrap gap-1.5">
          {view.bytes.map((b, i) => {
            const col = Math.floor(i / 4);
            const active = col === f;
            const done = col < f;
            return (
              <div
                key={i}
                className={cn(
                  'mono flex w-11 flex-col items-center rounded-lg border py-1 text-center transition-all duration-300',
                  active
                    ? 'scale-105 border-a1 bg-a1/20 text-a1 shadow-[0_0_12px_var(--a1)]'
                    : done
                      ? 'border-a3/40 bg-a3/10 text-a3'
                      : 'border-line text-mute/50',
                )}
              >
                <span className="text-[8.5px] text-mute">b{i}</span>
                <span className="text-[12.5px] font-bold">{hex2(b)}</span>
                <span className="text-[8.5px] text-mute/80">{printable(b)}</span>
              </div>
            );
          })}
        </div>
      </Card>
      <div className="mx-auto max-w-sm">
        <StateGrid
          title="4×4 State Matrix (column-major fill)"
          bytes={view.bytes}
          tone="a1"
          cellClass={(_r, col) =>
            col === f
              ? 'border-a1 bg-a1/25 text-a1 shadow-[0_0_14px_var(--a1)] scale-[1.04]'
              : col < f
                ? 'border-a3/50 bg-a3/10 text-a3'
                : 'border-line/50 bg-bg/40 text-mute/30'
          }
          cellLabel={(_r, col, idx) => (col <= f ? hex2(view.bytes[idx]) : '··')}
        />
      </div>
    </div>
  );
}

/* ------------------------------ 3. AddRoundKey ------------------------------ */
function AddRoundKeyView({ view, frame }: { view: AesAddKeyView; frame: number }) {
  const col = Math.min(3, frame);
  const colCls = (tone: 'a1' | 'a2' | 'a3') => (_r: number, c: number) =>
    c === col
      ? {
          a1: 'border-a1 bg-a1/25 text-a1 shadow-[0_0_14px_var(--a1)] scale-[1.04]',
          a2: 'border-a2 bg-a2/25 text-a2 shadow-[0_0_14px_var(--a2)] scale-[1.04]',
          a3: 'border-a3 bg-a3/25 text-a3 shadow-[0_0_14px_var(--a3)] scale-[1.04]',
        }[tone]
      : c < col
        ? 'border-a3/35 bg-a3/10 text-a3/90'
        : 'border-line/60 bg-bg/40 text-mute/50';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="a4">State ⊕ Round Key K{view.keyIdx}</Chip>
        <Chip tone="a1">Active column: {col}</Chip>
      </div>
      <div className="grid items-center gap-3 xl:grid-cols-[1fr_auto_1fr_auto_1fr]">
        <StateGrid title="State (before)" bytes={view.before} cellClass={colCls('a1')} />
        <div className="text-center text-3xl font-bold text-a4">⊕</div>
        <StateGrid title={`Round Key K${view.keyIdx}`} bytes={view.roundKey} cellClass={colCls('a2')} />
        <div className="text-center text-3xl font-bold text-a4">=</div>
        <StateGrid
          title="State (after)"
          bytes={view.after}
          flip
          cellClass={(_r, c) =>
            c === col
              ? 'border-a3 bg-a3/25 text-a3 shadow-[0_0_14px_var(--a3)] scale-[1.04]'
              : c < col
                ? 'border-a3/45 bg-a3/10 text-a3'
                : 'border-line/40 bg-bg/40 text-mute/25'
          }
          cellLabel={(_r, c, idx) => (c <= col ? hex2(view.after[idx]) : '··')}
        />
      </div>
      <Card title={`Column ${col} byte-by-byte XOR`} tone="a4">
        <div className="grid gap-2 sm:grid-cols-4">
          {[0, 1, 2, 3].map((r) => {
            const idx = col * 4 + r;
            return (
              <div key={r} className="mono rounded-lg border border-a4/30 bg-bg/50 px-2.5 py-2 text-center text-[12px]">
                <span className="text-a1">{hex2(view.before[idx])}</span>
                <span className="mx-1 text-a4">⊕</span>
                <span className="text-a2">{hex2(view.roundKey[idx])}</span>
                <span className="mx-1 text-mute">=</span>
                <span className="font-bold text-a3">{hex2(view.after[idx])}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------ 4. SubBytes ------------------------------ */
function SubBytesView({ view, frame }: { view: AesSubBytesView; frame: number }) {
  const box = view.inv ? INV_SBOX : SBOX;
  const activeIdx = view.perByte ? Math.min(15, Math.max(0, frame)) : -1;
  const activeCol = view.perByte ? -1 : Math.min(3, Math.max(0, frame));
  const curByte = view.perByte ? view.before[activeIdx] : view.before[activeCol * 4];
  const curRow = (curByte >>> 4) & 0xf;
  const curCol = curByte & 0xf;
  const curOut = box[curByte];
  const colHitSet = new Set(
    view.perByte ? [] : [0, 1, 2, 3].map((r) => view.before[activeCol * 4 + r]),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={view.inv ? 'a5' : 'a1'}>{view.inv ? 'InvSubBytes (Inverse S-Box)' : 'SubBytes (AES S-Box)'}</Chip>
        {view.perByte ? (
          <Chip tone="a4">
            0x{hex2(curByte)} → row {curRow.toString(16).toUpperCase()}, col {curCol.toString(16).toUpperCase()} → 0x{hex2(curOut)}
          </Chip>
        ) : (
          <Chip tone="a4">Active column: {activeCol}</Chip>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(280px,1fr)_minmax(340px,1.25fr)]">
        <div className="space-y-3">
          <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <StateGrid
              title="Before"
              bytes={view.before}
              cellClass={(_r, c, idx) =>
                (view.perByte ? idx === activeIdx : c === activeCol)
                  ? 'border-a4 bg-a4/25 text-a4 shadow-[0_0_14px_var(--a4)] scale-[1.05]'
                  : (view.perByte ? idx < activeIdx : c < activeCol)
                    ? 'border-a1/40 bg-a1/10 text-a1/90'
                    : 'border-line/60 bg-bg/40 text-mute/50'
              }
            />
            <div className="text-center text-2xl font-bold text-a4">→</div>
            <StateGrid
              title="After"
              bytes={view.after}
              flip
              cellClass={(_r, c, idx) =>
                (view.perByte ? idx === activeIdx : c === activeCol)
                  ? 'border-a3 bg-a3/25 text-a3 shadow-[0_0_14px_var(--a3)] scale-[1.05]'
                  : (view.perByte ? idx < activeIdx : c < activeCol)
                    ? 'border-a3/45 bg-a3/10 text-a3'
                    : 'border-line/40 bg-bg/40 text-mute/25'
              }
              cellLabel={(_r, c, idx) =>
                (view.perByte ? idx <= activeIdx : c <= activeCol) ? hex2(view.after[idx]) : '··'
              }
            />
          </div>
          {!view.perByte && (
            <Card title={`Column ${activeCol} lookups`} tone="a5">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {[0, 1, 2, 3].map((r) => {
                  const i = activeCol * 4 + r;
                  const b = view.before[i];
                  return (
                    <div key={r} className="mono rounded border border-a5/30 bg-bg/50 px-2 py-1 text-center text-[11.5px]">
                      <span className="text-a4">{hex2(b)}</span>
                      <span className="mx-1 text-mute">→</span>
                      <span className="font-bold text-a3">{hex2(view.after[i])}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        {/* Full 16×16 S-Box lookup table */}
        <div className="panel overflow-x-auto p-2.5">
          <div className="eyebrow mb-1.5">{view.inv ? 'Inverse S-Box (16×16)' : 'AES S-Box (16×16)'}</div>
          <table className="mono w-full min-w-[360px] border-collapse text-center text-[9.5px] sm:text-[10px]">
            <thead>
              <tr>
                <th className="p-0.5 text-mute" />
                {Array.from({ length: 16 }, (_, c) => (
                  <th
                    key={c}
                    className={cn(
                      'p-0.5 font-bold',
                      c === curCol ? 'text-a1' : 'text-mute/70',
                    )}
                  >
                    {c.toString(16).toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 16 }, (_, r) => (
                <tr key={r}>
                  <th className={cn('p-0.5 font-bold', r === curRow ? 'text-a4' : 'text-mute/70')}>
                    {r.toString(16).toUpperCase()}
                  </th>
                  {Array.from({ length: 16 }, (_, c) => {
                    const cellVal = r * 16 + c;
                    const hit = r === curRow && c === curCol;
                    const colHit = !view.perByte && !hit && colHitSet.has(cellVal);
                    const inRow = r === curRow;
                    const inCol = c === curCol;
                    return (
                      <td
                        key={c}
                        className={cn(
                          'rounded-[3px] px-[2px] py-[2px] transition-colors',
                          hit
                            ? 'bg-a3 font-black text-bg shadow-[0_0_8px_var(--a3)]'
                            : colHit
                              ? 'bg-a5/35 font-bold text-a5 ring-1 ring-a5/60'
                              : inRow
                                ? 'bg-a4/20 text-a4'
                                : inCol
                                  ? 'bg-a1/20 text-a1'
                                  : 'text-mute/75',
                        )}
                      >
                        {hex2(box[cellVal])}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ 5. ShiftRows ------------------------------ */
function ShiftRowsView({ view, frame }: { view: AesShiftRowsView; frame: number }) {
  const { dur } = useAnim();
  const f = Math.min(3, Math.max(0, frame));
  const dirLabel = view.inv ? '→ right' : '← left';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="a2">{view.inv ? 'InvShiftRows' : 'ShiftRows'}</Chip>
        <Chip tone="a4">Row {f}: shift {f} byte{f === 1 ? '' : 's'} {dirLabel}</Chip>
      </div>
      <Card title="Row-by-row cyclic shift" tone="a2">
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((row) => {
            const shifted = row <= f;
            const active = row === f;
            const data = shifted ? view.after : view.before;
            return (
              <div
                key={row}
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-xl border p-2 transition-all duration-300',
                  active ? 'border-a2 bg-a2/15 shadow-[0_0_16px_-6px_var(--a2)]' : shifted ? 'border-a3/35 bg-a3/5' : 'border-line/60 bg-bg/30',
                )}
              >
                <div className="w-24 shrink-0">
                  <div className="text-[11px] font-bold text-ink">Row {row}</div>
                  <div className="mono text-[10px] text-a4">
                    {row === 0 ? 'no shift' : `${view.inv ? '>>' : '<<'} ${row}`}
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-4 gap-2" style={{ transitionDuration: `${dur}ms` }}>
                  {[0, 1, 2, 3].map((col) => {
                    const idx = col * 4 + row;
                    const srcCol = view.inv ? (col - row + 4) % 4 : (col + row) % 4;
                    return (
                      <div
                        key={col}
                        title={shifted && row > 0 ? `from col ${srcCol}` : `col ${col}`}
                        className={cn(
                          'mono relative rounded-lg border py-2 text-center text-[13px] font-bold transition-all duration-300',
                          active
                            ? 'border-a2 bg-a2/20 text-a2 pop'
                            : shifted
                              ? 'border-a3/50 bg-a3/10 text-a3'
                              : 'border-line bg-panel2/50 text-ink/80',
                        )}
                      >
                        <span className="absolute left-1 top-0.5 text-[7.5px] font-medium text-mute/75">
                          {shifted && row > 0 ? `←c${srcCol}` : `c${col}`}
                        </span>
                        {shifted ? <FlipValue value={hex2(data[idx])} /> : hex2(data[idx])}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <StateGrid title="Before" bytes={view.before} tone="a1" cellClass={(r) => (r === f ? 'border-a4 bg-a4/20 text-a4' : 'border-line/60 bg-bg/40 text-mute/60')} />
        <div className="text-center text-2xl font-bold text-a4">→</div>
        <StateGrid
          title="After"
          bytes={view.after}
          tone="a3"
          cellClass={(r) =>
            r === f
              ? 'border-a3 bg-a3/25 text-a3 shadow-[0_0_12px_var(--a3)]'
              : r < f
                ? 'border-a3/45 bg-a3/10 text-a3'
                : 'border-line/40 bg-bg/40 text-mute/35'
          }
          cellLabel={(r, _c, idx) => (r <= f ? hex2(view.after[idx]) : hex2(view.before[idx]))}
        />
      </div>
    </div>
  );
}

/* ------------------------------ 6. MixColumns ------------------------------ */
function MixColumnsView({ view, frame }: { view: AesMixColView; frame: number }) {
  const col = Math.min(3, frame);
  const inCol = [0, 1, 2, 3].map((r) => view.before[col * 4 + r]);
  const outCol = [0, 1, 2, 3].map((r) => view.after[col * 4 + r]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={view.inv ? 'a5' : 'a4'}>{view.inv ? 'InvMixColumns (GF(2⁸))' : 'MixColumns (GF(2⁸))'}</Chip>
        <Chip tone="a1">Active column: {col}</Chip>
      </div>
      <div className="grid items-center gap-3 xl:grid-cols-[minmax(140px,0.85fr)_auto_minmax(150px,1fr)_auto_minmax(150px,1fr)]">
        <div>
          <div className="eyebrow mb-1.5">{view.inv ? 'Inverse Matrix' : 'MDS Matrix'}</div>
          <div className="grid grid-cols-4 gap-1">
            {view.matrix.flatMap((row, r) =>
              row.map((v, c) => (
                <div
                  key={`${r}-${c}`}
                  className="mono rounded-md border border-a4/40 bg-a4/10 py-1.5 text-center text-[11.5px] font-bold text-a4"
                >
                  {hex2(v)}
                </div>
              )),
            )}
          </div>
        </div>
        <div className="text-center text-2xl font-bold text-a4">×</div>
        <StateGrid
          title="Before"
          bytes={view.before}
          cellClass={(_r, c) =>
            c === col
              ? 'border-a1 bg-a1/25 text-a1 shadow-[0_0_12px_var(--a1)] scale-[1.04]'
              : 'border-line/60 bg-bg/40 text-mute/50'
          }
        />
        <div className="text-center text-2xl font-bold text-a4">=</div>
        <StateGrid
          title="After"
          bytes={view.after}
          flip
          cellClass={(_r, c) =>
            c === col
              ? 'border-a3 bg-a3/25 text-a3 shadow-[0_0_12px_var(--a3)] scale-[1.04]'
              : c < col
                ? 'border-a3/45 bg-a3/10 text-a3'
                : 'border-line/40 bg-bg/40 text-mute/25'
          }
          cellLabel={(_r, c, idx) => (c <= col ? hex2(view.after[idx]) : '··')}
        />
      </div>

      <Card title={`Column ${col} — GF(2⁸) dot products (mod 0x11B)`} tone="a4">
        <div className="space-y-1.5">
          {[0, 1, 2, 3].map((r) => {
            const terms = [0, 1, 2, 3].map((k) => {
              const m = view.matrix[r][k];
              const s = inCol[k];
              const prod = gfMul(m, s);
              return (
                <span key={k} className="inline-flex items-center gap-0.5">
                  <span className="text-a4">{hex2(m)}</span>
                  <span className="text-mute">·</span>
                  <span className="text-a1">{hex2(s)}</span>
                  <span className="text-[10px] text-mute">({hex2(prod)})</span>
                  {k < 3 && <span className="mx-1 text-a5">⊕</span>}
                </span>
              );
            });
            return (
              <div key={r} className="mono flex flex-wrap items-center gap-1 rounded-lg border border-line/60 bg-bg/50 px-2.5 py-1.5 text-[11.5px]">
                <span className="mr-1 font-bold text-mute">s&apos;[{r},{col}] =</span>
                {terms}
                <span className="mx-1 text-mute">=</span>
                <span className="font-bold text-a3">{hex2(outCol[r])}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------ router ------------------------------ */
export function AesViews({ step, frame }: { step: AlgoStep<AesView>; frame: number }) {
  const v = step.view;
  switch (v.kind) {
    case 'key': return <KeyExpansionView view={v} frame={frame} />;
    case 'load': return <LoadStateView view={v} frame={frame} />;
    case 'ark': return <AddRoundKeyView view={v} frame={frame} />;
    case 'sub': return <SubBytesView view={v} frame={frame} />;
    case 'shift': return <ShiftRowsView view={v} frame={frame} />;
    case 'mix': return <MixColumnsView view={v} frame={frame} />;
    default: return null;
  }
}
