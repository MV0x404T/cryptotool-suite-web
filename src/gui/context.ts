import { createContext, useContext } from 'react';

export interface AnimState {
  speed: number;
  /** base animation duration in ms, already divided by speed */
  dur: number;
  reduce: boolean;
}
export const AnimCtx = createContext<AnimState>({ speed: 1, dur: 450, reduce: false });
export const useAnim = () => useContext(AnimCtx);

export interface HoverState {
  /** hovered bit index inside the live output */
  outBit: number | null;
  setOutBit: (n: number | null) => void;
}
export const HoverCtx = createContext<HoverState>({ outBit: null, setOutBit: () => {} });
export const useHover = () => useContext(HoverCtx);

export const cn = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
