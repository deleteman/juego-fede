// Hash de estado = hash del guardado: un solo camino (ADR 0002). No llamar dentro del tick.
import type { World } from '../world/world';
import { fnv1a32 } from './rng';
import { serialize } from './serialize';

export function hashWorld(world: World): number {
  return fnv1a32(new Uint8Array(serialize(world)));
}
