// Lado worker del puente: encola comandos, avanza la sim y publica snapshots (ADR 0003).
// Sin temporizador: quien lo usa llama a step() a 10 Hz (sim.worker.ts) o a mano (tests).
import {
  applyCommand,
  createCtx,
  createWorld,
  deserialize,
  grantCarried,
  serialize,
  snapshotBytes,
  WEATHER_EVENTS,
  tick,
  writeSnapshot,
  type SimContent,
  type World,
} from '@barbecho/sim';
import { TICK_HZ, type FromWorker, type LoadSource, type Port, type ToWorker } from './protocol';

/** Buffers en vuelo como máximo; sin buffer libre se salta la publicación del tick. */
const MAX_BUFFERS = 3;
/** Ticks por step() mientras el jugador duerme: la noche (≈2.500 ticks) pasa en un par de llamadas. */
const SLEEP_BURST = 1500;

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

export type HostOptions = {
  /** Guardado actual y copia del día anterior; se prueba uno, luego el otro, luego partida nueva. */
  save?: ArrayBuffer | null;
  backup?: ArrayBuffer | null;
  /** Objetos que se meten en la mochila al arrancar (`?backpack=`, solo devTools); lo que no existe o no cabe se salta. */
  backpack?: readonly (readonly [string, number])[];
  /** Pausa y reanudación las gestiona quien lleva el reloj (sim.worker.ts). */
  onControl?: (kind: 'pause' | 'resume') => void;
};

function load(seed: number, content: SimContent, options: HostOptions): { world: World; source: LoadSource } {
  const candidates: [ArrayBuffer | null | undefined, LoadSource][] = [
    [options.save, 'save'],
    [options.backup, 'backup'],
  ];
  for (const [buf, source] of candidates) {
    if (buf === null || buf === undefined) continue;
    const result = deserialize(buf);
    if (result.ok) return { world: result.world, source };
  }
  return { world: createWorld(seed, content), source: 'new' };
}

/** `ticksPerStats`: cada cuántos ticks se publican las métricas (TICK_HZ = una vez por segundo a 1×). */
export function createSimHost(
  port: Port,
  seed: number,
  content: SimContent,
  ticksPerStats = TICK_HZ,
  options: HostOptions = {},
): SimHost {
  const { world, source } = load(seed, content, options);
  const ctx = createCtx(world, content);
  for (const [item, qty] of options.backpack ?? []) grantCarried(world, ctx, item, qty);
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
      case 'save':
        publishSave(false);
        return;
      case 'pause':
      case 'resume':
        options.onControl?.(msg.kind);
        return;
      case 'init':
        return; // ya inicializado
    }
  };

  const dayOf = (): number => Math.floor(world.tick / content.config.ticksPerDay);

  function publishSave(rotate: boolean): void {
    const buf = serialize(world);
    const msg: FromWorker = { kind: 'save', buf, rotate, day: dayOf() };
    port.postMessage(msg, [buf]);
  }

  const loaded: FromWorker = { kind: 'loaded', source, day: dayOf() };
  port.postMessage(loaded, []);

  let tickMsSum = 0;
  let tickMsMax = 0;
  let sinceStats = 0;

  function publishStats(): void {
    const msg: FromWorker = {
      kind: 'stats',
      tickMsAvg: tickMsSum / sinceStats,
      tickMsMax,
      agents: 1 + world.zombies.agents.count, // el jugador y los zombies de la región activa
      dropped,
    };
    port.postMessage(msg, []);
    tickMsSum = 0;
    tickMsMax = 0;
    sinceStats = 0;
  }

  const snapshotSize = snapshotBytes(world.farm.width, world.farm.height);

  /** Un tick con sus efectos fuera de la sim: guardado del amanecer y eventos para la UI. */
  function runTick(): void {
    const t0 = performance.now();
    tick(world, ctx);
    const ms = performance.now() - t0;
    tickMsSum += ms;
    if (ms > tickMsMax) tickMsMax = ms;
    if (++sinceStats === ticksPerStats) publishStats();
    const events = ctx.events;
    if (events.length === 0) return;
    for (let i = 0; i < events.length; i++) {
      // Guardado del amanecer (GDD): rota la copia del día anterior.
      if (events[i]?.type === WEATHER_EVENTS.dawn) publishSave(true);
    }
    // Pocos por día: un mensaje con copia es aceptable (no es por frame).
    const msg: FromWorker = { kind: 'events', events: events.slice() };
    port.postMessage(msg, []);
  }

  return {
    step: () => {
      runTick();
      // Refugiado: la noche pasa de golpe; mismos ticks, mismo resultado, sin snapshots intermedios.
      for (let i = 0; i < SLEEP_BURST && world.player.sleeping === 1; i++) runTick();
      let buf = free.pop();
      if (buf === undefined) {
        if (allocated >= MAX_BUFFERS) {
          dropped++;
          return;
        }
        buf = new ArrayBuffer(snapshotSize);
        allocated++;
      }
      writeSnapshot(world, content, buf);
      const msg: FromWorker = { kind: 'snapshot', buf };
      port.postMessage(msg, [buf]);
    },
    stats: () => ({ tick: world.tick, queued: world.commands.length, allocated, free: free.length, dropped }),
  };
}
