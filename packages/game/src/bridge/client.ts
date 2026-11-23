// Lado hilo principal del puente: envía comandos, recibe snapshots e interpola (ADR 0003).
import { copyFrame, createFrame, readSnapshot, type Command, type SimEvent, type SnapshotFrame } from '@barbecho/sim';
import { TICK_MS, type FromWorker, type Port, type ToWorker, type WorkerStats, type LoadSource } from './protocol';

/** Estado interpolado para el render; `tick` es fraccionario y `alpha` (0–1) es cuánto se ha andado de `previous()` a `latest()`. */
export type RenderFrame = { tick: number; alpha: number; playerX: number; playerY: number };

export function createRenderFrame(): RenderFrame {
  return { tick: 0, alpha: 0, playerX: 0, playerY: 0 };
}

export type SimClient = {
  send(command: Command): void;
  /** Interpola entre los dos últimos snapshots; false hasta que llega el primero. */
  sample(now: number, out: RenderFrame): boolean;
  /** Último snapshot recibido (no interpolado). */
  latest(): Readonly<SnapshotFrame>;
  /** El snapshot anterior a `latest()`: el otro extremo de la interpolación (agentes). */
  previous(): Readonly<SnapshotFrame>;
  /** Snapshots descartados por versión incompatible. */
  rejected(): number;
  /** Últimas métricas del worker, o null si aún no llegaron. */
  workerStats(): WorkerStats | null;
  /** Pide un guardado (segundo plano); llega por `onSave`. */
  requestSave(): void;
  pause(): void;
  resume(): void;
};

export type ClientOptions = {
  seed: number;
  /** Tamaño del mapa (content.terrain): fija el tamaño de los snapshots. */
  width: number;
  height: number;
  /** Eventos de cada tick con eventos (avisos, Crónica). */
  onEvents?: (events: readonly SimEvent[]) => void;
  /** Multiplicador del reloj de la sim (1 = 10 Hz). Solo devTools lo sube. */
  timescale?: number;
  /** Errantes al empezar una partida nueva en vez de los de content. Solo devTools (`?zombies=`), para medir. */
  zombies?: number;
  /** Objetos para la mochila al arrancar (`?backpack=firewood:10`). Solo devTools, para probar. */
  backpack?: readonly (readonly [string, number])[];
  now: () => number;
  onSnapshot?: (frame: Readonly<SnapshotFrame>) => void;
  /** Guardado y copia del día anterior para arrancar; sin ellos, partida nueva. */
  save?: ArrayBuffer | null;
  backup?: ArrayBuffer | null;
  /** El worker manda un guardado: quien lo recibe lo escribe (SaveStore). */
  onSave?: (buf: ArrayBuffer, rotate: boolean, day: number) => void;
  onLoaded?: (source: LoadSource, day: number) => void;
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function createSimClient(port: Port, options: ClientOptions): SimClient {
  let prev = createFrame(options.width, options.height);
  let curr = createFrame(options.width, options.height);
  let received = 0;
  let rejected = 0;
  let arrival = 0;
  let stats: WorkerStats | null = null;

  const post = (msg: ToWorker, transfer: Transferable[] = []): void => port.postMessage(msg, transfer);

  port.onmessage = (event) => {
    const msg = event.data as FromWorker;
    if (msg.kind === 'stats') {
      stats = msg;
      return;
    }
    if (msg.kind === 'save') {
      options.onSave?.(msg.buf, msg.rotate, msg.day);
      return;
    }
    if (msg.kind === 'events') {
      options.onEvents?.(msg.events);
      return;
    }
    if (msg.kind === 'loaded') {
      options.onLoaded?.(msg.source, msg.day);
      return;
    }
    // Se intercambian las referencias: el frame actual pasa a ser el anterior sin copiar.
    const spare = prev;
    prev = curr;
    curr = spare;
    if (readSnapshot(msg.buf, curr)) {
      if (received === 0) copyFrame(curr, prev);
      received++;
      arrival = options.now();
      options.onSnapshot?.(curr);
    } else {
      rejected++;
      curr = prev;
      prev = spare;
    }
    // Ya copiado a los frames: el buffer vuelve al pool del worker.
    post({ kind: 'recycle', buf: msg.buf }, [msg.buf]);
  };

  const save = options.save ?? null;
  const backup = options.backup ?? null;
  const transfer = [save, backup].filter((b): b is ArrayBuffer => b !== null);
  post(
    {
      kind: 'init',
      seed: options.seed,
      timescale: options.timescale ?? 1,
      zombies: options.zombies ?? null,
      backpack: options.backpack ?? [],
      save,
      backup,
    },
    transfer,
  );

  return {
    send: (command) => post({ kind: 'command', command }),
    sample(now, out) {
      if (received === 0) return false;
      const t = Math.min(Math.max((now - arrival) / TICK_MS, 0), 1);
      out.alpha = t;
      out.tick = lerp(prev.tick, curr.tick, t);
      out.playerX = lerp(prev.playerX, curr.playerX, t);
      out.playerY = lerp(prev.playerY, curr.playerY, t);
      return true;
    },
    latest: () => curr,
    previous: () => prev,
    rejected: () => rejected,
    workerStats: () => stats,
    requestSave: () => post({ kind: 'save' }),
    pause: () => post({ kind: 'pause' }),
    resume: () => post({ kind: 'resume' }),
  };
}
