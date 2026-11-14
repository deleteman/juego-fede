// Lado worker del puente: encola comandos, avanza la sim y publica snapshots (ADR 0003).
// Sin temporizador: quien lo usa llama a step() a 10 Hz (sim.worker.ts) o a mano (tests).
import {
  applyCommand,
  createCtx,
  createWorld,
  SNAPSHOT_BYTES,
  tick,
  writeSnapshot,
  type SimContent,
} from '@barbecho/sim';
import type { FromWorker, Port, ToWorker } from './protocol';

/** Buffers en vuelo como máximo; sin buffer libre se salta la publicación del tick. */
const MAX_BUFFERS = 3;

export type HostStats = {
  tick: number;
  /** Comandos recibidos que se aplicarán en el próximo tick. */
  queued: number;
  allocated: number;
  free: number;
  dropped: number;
};

export type SimHost = {
  readonly step: () => void;
  readonly stats: () => HostStats;
};

export function createSimHost(port: Port, seed: number, content: SimContent): SimHost {
  const world = createWorld(seed);
  const ctx = createCtx(world, content);
  const free: ArrayBuffer[] = [];
  let allocated = 0;
  let dropped = 0;

  port.onmessage = (event) => {
    const msg = event.data as ToWorker;
    switch (msg.kind) {
      case 'command':
        applyCommand(world, msg.command);
        return;
      case 'recycle':
        free.push(msg.buf);
        return;
      case 'init':
        return; // ya inicializado
    }
  };

  return {
    step: () => {
      tick(world, ctx);
      let buf = free.pop();
      if (buf === undefined) {
        if (allocated >= MAX_BUFFERS) {
          dropped++;
          return;
        }
        buf = new ArrayBuffer(SNAPSHOT_BYTES);
        allocated++;
      }
      writeSnapshot(world, buf);
      const msg: FromWorker = { kind: 'snapshot', buf };
      port.postMessage(msg, [buf]);
    },
    stats: () => ({ tick: world.tick, queued: world.commands.length, allocated, free: free.length, dropped }),
  };
}
