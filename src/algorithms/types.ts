// Shared data contracts between the algorithm layer (pure logic) and the GUI layer.
// Every algorithm returns an AlgoRun: a list of fine-grained steps carrying all the
// intermediate states needed to animate each micro-operation.

export type AlgoId = 'des' | 'aes' | 'sha1' | 'rsa' | 'dh' | 'rc4' | 'chacha20';
export type CipherMode = 'encrypt' | 'decrypt';

export interface Phase {
  id: string;
  label: string;
}

export interface Preview {
  label: string;
  bin: string;
  hex: string;
  /** bits revealed per animation frame (undefined = show everything) */
  progress?: number;
  /** explains where a given output bit comes from (used by hover) */
  origin?: (bit: number) => string;
}

export interface AlgoStep<V = unknown> {
  phase: number;
  title: string;
  sub?: string;
  /** Arabic theory text */
  theory: string;
  /** live one-line detail for the current micro frame */
  detail?: (frame: number) => string;
  frames: number;
  /** auto-play delay per frame at 1x speed (ms) */
  frameMs: number;
  view: V;
  preview: Preview;
  sound?: 'tick' | 'swap' | 'none';
}

export interface AlgoResult {
  label: string;
  hex: string;
  bin: string;
  text?: string;
}

export interface AlgoRun<V = unknown> {
  algo: AlgoId;
  phases: Phase[];
  steps: AlgoStep<V>[];
  result: AlgoResult;
  notes: string[];
}

export interface RunInput {
  plain: number[];
  key: number[];
  keyText: string;
}

/* ---------- views shared by all algorithms ---------- */
export interface FlowNode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  w?: number;
  tone?: 'a1' | 'a2' | 'a3' | 'a4' | 'a5';
}

export interface OverviewView {
  kind: 'overview';
  nodes: FlowNode[];
  edges: [string, string][];
  info: { label: string; value: string }[];
  width?: number;
  height: number;
}

export interface FinalView {
  kind: 'final';
  label: string;
  hex: string;
  bin: string;
  text?: string;
  base64?: string;
  lines?: { label: string; value: string }[];
}
