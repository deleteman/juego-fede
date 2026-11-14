// Mensajes entre el hilo principal y el worker de la sim (ADR 0003).
import type { Command } from '@barbecho/sim';

export const TICK_HZ = 10;
export const TICK_MS = 1000 / TICK_HZ;

export type ToWorker =
  | { readonly kind: 'init'; readonly seed: number }
  | { readonly kind: 'command'; readonly command: Command }
  /** Devuelve un buffer de snapshot ya leído al pool del worker. */
  | { readonly kind: 'recycle'; readonly buf: ArrayBuffer };

/** Métricas del worker para el overlay de debug; una vez por segundo, fuera del snapshot. */
export type WorkerStats = {
  readonly tickMsAvg: number;
  readonly tickMsMax: number;
  readonly agents: number;
  readonly dropped: number;
};

export type FromWorker =
  { readonly kind: 'snapshot'; readonly buf: ArrayBuffer } | ({ readonly kind: 'stats' } & WorkerStats);

/** Lo mínimo de MessagePort/Worker/DedicatedWorkerGlobalScope que usa el puente. */
export type Port = {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((event: MessageEvent) => void) | null;
};
