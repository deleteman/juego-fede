// Qué efectos dispara el cambio entre dos snapshots: casillas que se apagan (ceniza), que se encalan (polvo) y
// nodos que brotan (esporas); y la lista de casillas ardiendo, que emiten chispas y humo mientras dure. Puro:
// se prueba sin Phaser. No decide nada del juego: solo compara bytes del snapshot.
import { GROUND_FLAG, NODE_CROP, type SnapshotFrame } from '@barbecho/sim';

export const BURST = { ash: 0, dust: 1, spores: 2 } as const;
export type BurstKind = (typeof BURST)[keyof typeof BURST];

/** Lo que el detector rellena in place; `bursts` son pares (kind, tile) en las primeras 2·`burstCount` filas. */
export type GroundDiff = {
  readonly prevCrop: Uint8Array;
  readonly prevGround: Uint8Array;
  /** Tiles ardiendo ahora (las primeras `burningCount` filas). */
  readonly burning: Uint32Array;
  burningCount: number;
  readonly bursts: Uint32Array;
  burstCount: number;
  /** false hasta el primer frame: al cargar una partida lo que ya estaba no es un cambio. */
  primed: boolean;
};

export function createGroundDiff(n: number, maxBursts: number): GroundDiff {
  return {
    prevCrop: new Uint8Array(n),
    prevGround: new Uint8Array(n),
    burning: new Uint32Array(n),
    burningCount: 0,
    bursts: new Uint32Array(maxBursts * 2),
    burstCount: 0,
    primed: false,
  };
}

function burst(d: GroundDiff, kind: BurstKind, i: number): void {
  const at = d.burstCount * 2;
  if (at + 1 >= d.bursts.length) return;
  d.bursts[at] = kind;
  d.bursts[at + 1] = i;
  d.burstCount++;
}

/** Compara `frame` con lo último visto y lo guarda para la próxima vez. Sin asignaciones. */
export function diffGround(d: GroundDiff, frame: Readonly<SnapshotFrame>): void {
  const n = d.prevGround.length;
  const primed = d.primed;
  d.burningCount = 0;
  d.burstCount = 0;
  for (let i = 0; i < n; i++) {
    const g = frame.ground[i] ?? 0;
    const crop = frame.farmCrop[i] ?? 0;
    if ((g & GROUND_FLAG.burning) !== 0) d.burning[d.burningCount++] = i;
    if (primed) {
      const was = d.prevGround[i] ?? 0;
      if ((was & GROUND_FLAG.burning) !== 0 && (g & GROUND_FLAG.burning) === 0) burst(d, BURST.ash, i);
      if ((was & GROUND_FLAG.limed) === 0 && (g & GROUND_FLAG.limed) !== 0) burst(d, BURST.dust, i);
      if (d.prevCrop[i] !== NODE_CROP && crop === NODE_CROP) burst(d, BURST.spores, i);
    }
    d.prevGround[i] = g;
    d.prevCrop[i] = crop;
  }
  d.primed = true;
}
