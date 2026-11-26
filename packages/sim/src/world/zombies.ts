// Zombies de la región activa: una tabla SoA (agents.ts) y si ya se sembró la población inicial.
// La rejilla de vecinos es derivada (se reconstruye cada tick) y vive en `zombieScratch`, fuera del guardado.
import type { Content } from '@barbecho/content';
import { createSpatialHash, type SpatialHash } from '../core/spatial-hash';
import { createAgentTable, type AgentTable } from './agents';

/** Estados de la máquina del Errante (`AgentTable.state`). */
/** Desde `stunned` en adelante el zombie está inmovilizado hasta `hold` (combat.ts lo levanta). */
export const ZSTATE = { drift: 0, investigate: 1, chase: 2, herd: 3, stunned: 4, down: 5 } as const;
export type ZState = (typeof ZSTATE)[keyof typeof ZSTATE];

/** Tipos de zombie (`AgentTable.kind`). */
export const ZKIND = { errante: 0, griton: 1 } as const;

export type Zombies = {
  agents: AgentTable;
  /** 1 = la población inicial ya apareció (no vuelve a aparecer al cargar). */
  seeded: number;
  /** Id + 1 de la causa de la última horda avisada (0 = ninguna): los ids crecen, así que cada estímulo avisa una vez. */
  lastHorde: number;
};

type ZombiesContent = Pick<Content, 'zombies'>;

export function createZombies(content: ZombiesContent): Zombies {
  return { agents: createAgentTable(content.zombies.capacity), seeded: 0, lastHorde: 0 };
}

/** Guardados anteriores a los zombies (v < 9): tabla mínima que `ensureZombies` sustituye. */
export function emptyZombies(): Zombies {
  return { agents: createAgentTable(1), seeded: 0, lastHorde: 0 };
}

/** Guardados v < 9 cargan sin tabla real: se crea con la capacidad de content al ligarlos. */
export function ensureZombies(z: Zombies, content: ZombiesContent): void {
  if (z.agents.capacity >= content.zombies.capacity || z.agents.count > 0) return;
  z.agents = createAgentTable(content.zombies.capacity);
}

export type ZombieScratch = {
  readonly grid: SpatialHash;
  /** Vecinos de una consulta. */
  readonly near: Int32Array;
  /** Errantes que acudieron a cada pulso de sonido este tick (índice = fila del pulso). */
  readonly heard: Int32Array;
  /** Miembros de una horda ya avisada que dejan su estímulo por cada pulso este tick (índice = fila del pulso). */
  readonly diverted: Int32Array;
  /** Punto que se consulta (x, y): no se pasan doubles sueltos a funciones por agente. */
  readonly at: Float64Array;
  /** Salida de `loudestFrom`: nivel y fila del pulso. */
  readonly loud: Float64Array;
  /** Salida de los gradientes: (x, y) del centro de la celda elegida y la diferencia con la propia. */
  readonly step: Float64Array;
  /** Regla de horda: causas (memC) distintas de este tick, cuántos las comparten y la suma de sus (x, y). */
  readonly groupCause: Int32Array;
  readonly groupCount: Int32Array;
  readonly groupSum: Float64Array;
};

const scratches = new WeakMap<AgentTable, ZombieScratch>();

/** Derivado de la tabla; se crea la primera vez que se pide (no en el tick, salvo tras cargar). */
export function zombieScratch(t: AgentTable, content: Pick<Content, 'zombies' | 'terrain' | 'fields'>): ZombieScratch {
  const hit = scratches.get(t);
  if (hit !== undefined) return hit;
  const { width, height } = content.terrain;
  const s: ZombieScratch = {
    grid: createSpatialHash(width, height, content.zombies.gridCellTiles, t.capacity),
    near: new Int32Array(16),
    heard: new Int32Array(content.fields.sound.maxPulses),
    diverted: new Int32Array(content.fields.sound.maxPulses),
    at: new Float64Array(2),
    loud: new Float64Array(2),
    step: new Float64Array(3),
    // Tantos grupos como pulsos simultáneos: cada causa viva nació de un pulso.
    groupCause: new Int32Array(content.fields.sound.maxPulses),
    groupCount: new Int32Array(content.fields.sound.maxPulses),
    groupSum: new Float64Array(content.fields.sound.maxPulses * 2),
  };
  scratches.set(t, s);
  return s;
}
