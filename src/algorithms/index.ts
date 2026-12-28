// Algorithm registry: the single place where the GUI discovers algorithms.
import type { AlgoId, AlgoRun, CipherMode, Phase } from './types';
import { DES_PHASES, runDES } from './des';
import { AES_PHASES, runAES } from './aes';
import { SHA1_PHASES, runSHA1 } from './sha1';
import { RSA_PHASES, runRSA } from './rsa';
import { DH_PHASES, runDH } from './dh';
import { RC4_PHASES, runRC4 } from './rc4';
import { CHACHA_PHASES, runChaCha20 } from './chacha20';

export interface AlgoMeta {
  id: AlgoId;
  name: string;
  kind: string;
  blurb: string;
  usesKey: boolean;
  supportsDecrypt: boolean;
  keyLabel: string;
  keyHint: string;
  defaultKey: string;
  keyMode: 'text' | 'free';
  phases: Phase[];
  run: (plain: number[], key: number[], keyText: string, mode: CipherMode) => AlgoRun;
}

export const ALGORITHMS: AlgoMeta[] = [
  {
    id: 'des', name: 'DES', kind: 'Block cipher · 64-bit', blurb: '16 Feistel rounds',
    usesKey: true, supportsDecrypt: true, keyLabel: 'Key (8 bytes)', keyHint: '8 chars', defaultKey: 'SECRETK!', keyMode: 'free',
    phases: DES_PHASES, run: (p, k, _kt, mode) => runDES(p, k, mode) as AlgoRun,
  },
  {
    id: 'aes', name: 'AES-128', kind: 'Block cipher · 128-bit', blurb: '10 SPN rounds · 4×4',
    usesKey: true, supportsDecrypt: true, keyLabel: 'Key (16 bytes)', keyHint: '16 chars or hex', defaultKey: 'Thats my Kung Fu', keyMode: 'free',
    phases: AES_PHASES, run: (p, k, _kt, mode) => runAES(p, k, mode) as AlgoRun,
  },
  {
    id: 'sha1', name: 'SHA-1', kind: 'Hash · 160-bit', blurb: '80 rounds · A B C D E',
    usesKey: false, supportsDecrypt: false, keyLabel: 'Key (not used)', keyHint: 'hash has no key', defaultKey: '', keyMode: 'free',
    phases: SHA1_PHASES, run: (p) => runSHA1(p) as AlgoRun,
  },
  {
    id: 'rsa', name: 'RSA', kind: 'Asymmetric · public key', blurb: 'M^e mod n',
    usesKey: true, supportsDecrypt: true, keyLabel: 'Primes p,q  /  Seed', keyHint: 'e.g. 61,53', defaultKey: '61,53', keyMode: 'text',
    phases: RSA_PHASES, run: (p, _k, kt, mode) => runRSA(p, kt, mode) as AlgoRun,
  },
  {
    id: 'dh', name: 'Diffie-Hellman', kind: 'Key exchange · mod p', blurb: 'g^(ab) mod p',
    usesKey: true, supportsDecrypt: false, keyLabel: 'Params p,g  /  Seed', keyHint: 'e.g. 23,5', defaultKey: '23,5', keyMode: 'text',
    phases: DH_PHASES, run: (p, _k, kt) => runDH(p, kt) as AlgoRun,
  },
  {
    id: 'rc4', name: 'RC4', kind: 'Stream cipher', blurb: 'KSA + PRGA',
    usesKey: true, supportsDecrypt: true, keyLabel: 'Key (1–256 bytes)', keyHint: 'any length', defaultKey: 'Key', keyMode: 'free',
    phases: RC4_PHASES, run: (p, k, _kt, mode) => runRC4(p, k, mode) as AlgoRun,
  },
  {
    id: 'chacha20', name: 'ChaCha20', kind: 'Stream cipher · ARX', blurb: '20 rounds · 4×4 state',
    usesKey: true, supportsDecrypt: true, keyLabel: 'Key / Seed (32 bytes)', keyHint: 'padded to 32 bytes', defaultKey: 'chacha-secret-key', keyMode: 'free',
    phases: CHACHA_PHASES, run: (p, k, kt, mode) => runChaCha20(p, k, kt, mode) as AlgoRun,
  },
];

export const getAlgo = (id: AlgoId): AlgoMeta => ALGORITHMS.find((a) => a.id === id)!;

export { desEncryptQuick } from './des';
export { aesEncryptQuick } from './aes';
export { sha1Quick } from './sha1';
export { rsaQuick } from './rsa';
export { dhQuick } from './dh';
export { rc4Quick } from './rc4';
export { chachaBlockQuick } from './chacha20';
export type { AlgoId, AlgoRun, AlgoStep, CipherMode, Phase } from './types';
