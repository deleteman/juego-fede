// API pública de la simulación: `game` y `tools` no importan nada más.
export { createWorld, applyCommand, type World } from './world/world';
export { tick, createCtx, SYSTEMS, type TickCtx, type System, type SimContent } from './tick';
export { serialize, deserialize, SCHEMA_VERSION, type DeserializeResult } from './core/serialize';
export { hashWorld } from './core/hash';
export type { Command } from './core/commands';
export type { SimEvent, EventId, EventInput } from './core/events';
export type { Rng, RngStream } from './core/rng';

export const SIM_VERSION = 1;
