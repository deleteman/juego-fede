// API pública de la simulación: `game` y `tools` no importan nada más.
export { createWorld, applyCommand, type World } from './world/world';
export { tick, createCtx, SYSTEMS, type TickCtx, type System, type SimContent } from './tick';
export { serialize, deserialize, SCHEMA_VERSION, type DeserializeResult } from './core/serialize';
export { hashWorld } from './core/hash';
export {
  writeSnapshot,
  readSnapshot,
  createFrame,
  SNAPSHOT_BYTES,
  SNAPSHOT_VERSION,
  type SnapshotFrame,
} from './core/snapshot';
export { gameTime, createGameTime, type GameTime } from './core/time';
export type { Command } from './core/commands';
export type { SimEvent, EventId, EventInput } from './core/events';
export type { Rng, RngStream } from './core/rng';

export const SIM_VERSION = 1;
