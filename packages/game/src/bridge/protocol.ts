// Mensajes entre el hilo principal y el worker de la sim (ADR 0003).
import type { Command, SimEvent } from '@barbecho/sim';

export const TICK_HZ = 10;
export const TICK_MS = 1000 / TICK_HZ;
/** Tope de `?timescale=`: 1.000× son 10.000 ticks/s, un día en 0,6 s. */
export const MAX_TIMESCALE = 1000;

export type ToWorker =
  /**
   * `timescale` > 1 solo en builds con devTools (`?timescale=`): acelera el reloj de la sim.
   * `save` y `backup` son el guardado actual y la copia del día anterior (null si no hay).
   */
  | {
      readonly kind: 'init';
      readonly seed: number;
      readonly timescale: number;
      /** Errantes iniciales en vez de los de content (`?zombies=`, solo devTools); null = los de content. */
      readonly zombies: number | null;
      /** Objetos que se meten en la mochila al arrancar (`?backpack=`, solo devTools), con partida nueva o cargada. */
      readonly backpack: readonly (readonly [string, number])[];
      readonly save: ArrayBuffer | null;
      readonly backup: ArrayBuffer | null;
    }
  /** Pide un guardado ya (al pasar a segundo plano); no rota la copia del día anterior. */
  | { readonly kind: 'save' }
  /** Segundo plano: la sim deja de avanzar; al volver no recupera el tiempo pasado. */
  | { readonly kind: 'pause' }
  | { readonly kind: 'resume' }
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

/** De dónde salió el mundo al arrancar. */
export type LoadSource = 'save' | 'backup' | 'new';

export type FromWorker =
  | { readonly kind: 'snapshot'; readonly buf: ArrayBuffer }
  | ({ readonly kind: 'stats' } & WorkerStats)
  /** Guardado para escribir; `rotate` = es el del amanecer (el anterior pasa a copia del día previo). */
  | { readonly kind: 'save'; readonly buf: ArrayBuffer; readonly rotate: boolean; readonly day: number }
  | { readonly kind: 'loaded'; readonly source: LoadSource; readonly day: number }
  /** Eventos de un tick (pocos): avisos y Crónica en la UI. */
  | { readonly kind: 'events'; readonly events: readonly SimEvent[] };

/** Lo mínimo de MessagePort/Worker/DedicatedWorkerGlobalScope que usa el puente. */
export type Port = {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((event: MessageEvent) => void) | null;
};
