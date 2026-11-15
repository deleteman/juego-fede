// `pnpm bench:alloc`: asignaciones sostenidas del tick (presupuesto: 0 B/tick, PERF-BUDGETS).
// Usa el muestreo de heap de V8 (inspector) y atribuye cada muestra al archivo de la función que
// reserva: cuenta lo reservado en código de packages/sim/src. Medir heapUsed tenía ±25 KB de ruido
// (GC, JIT, el propio inspector); y buscar `tick` en la pila falla cuando V8 lo inlinea.
// Lo que reserva `emit` (objeto + actores por evento) se informa aparte: es diseño, no fuga.
import { Session } from 'node:inspector/promises';
import { CONTENT } from '@barbecho/content';
import { applyCommand, createCtx, createWorld, tick } from '@barbecho/sim';

/** 50 días de juego: V8 tarda ~1.000 pasadas horarias de farm en terminar de optimizarla. */
const WARMUP = CONTENT.config.ticksPerDay * 50;
const MEASURED = CONTENT.config.ticksPerDay * 20;
/** Bytes por muestra del perfilador: pequeño para no perder asignaciones sueltas. */
const SAMPLING_INTERVAL = 32;
/**
 * Medido en la 1.2: 0,76 B/tick, todo doubles que V8 encaja (HeapNumber) en código horario
 * (calendarAt, tiradas de rng, pasada de farm), nunca objetos propios. Un objeto por tick son ~100.
 */
const MAX_BYTES_PER_TICK = 1;
/** Eventos: objeto + array de actores, con margen; por encima, un emit está reservando de más. */
const MAX_BYTES_PER_EVENT = 256;

type ProfileNode = {
  callFrame: { functionName: string; url: string };
  selfSize: number;
  children: ProfileNode[];
};

const world = createWorld(7, CONTENT);
const ctx = createCtx(world, CONTENT);
applyCommand(world, { type: 'setMoveIntent', dx: 0.6, dy: 0.8 });
for (let i = 0; i < WARMUP; i++) tick(world, ctx);

const session = new Session();
session.connect();
// Sin los dos flags el perfil solo trae lo que sigue vivo al parar: lo que muere joven (lo típico
// de crear objetos por tick) no aparecería.
await session.post('HeapProfiler.startSampling', {
  samplingInterval: SAMPLING_INTERVAL,
  includeObjectsCollectedByMajorGC: true,
  includeObjectsCollectedByMinorGC: true,
});
let events = 0;
for (let i = 0; i < MEASURED; i++) {
  tick(world, ctx);
  events += ctx.events.length;
}
const { profile } = (await session.post('HeapProfiler.stopSampling')) as { profile: { head: ProfileNode } };
session.disconnect();

const SIM_SRC = '/packages/sim/src/';
const isSim = (n: ProfileNode): boolean => n.callFrame.url.includes(SIM_SRC);
const isEmit = (n: ProfileNode): boolean => n.callFrame.url.endsWith('/core/events.ts');
let tickBytes = 0;
let emitBytes = 0;
const hot = new Map<string, number>();
function walk(n: ProfileNode): void {
  if (n.selfSize > 0 && isSim(n)) {
    if (isEmit(n)) emitBytes += n.selfSize;
    else {
      tickBytes += n.selfSize;
      const where = `${n.callFrame.functionName || '(anónima)'} ${n.callFrame.url.split(SIM_SRC)[1] ?? ''}`;
      hot.set(where, (hot.get(where) ?? 0) + n.selfSize);
    }
  }
  for (const c of n.children) walk(c);
}
walk(profile.head);

const perTick = tickBytes / MEASURED;
const perEvent = events === 0 ? 0 : emitBytes / events;
console.log(
  `alloc-check: ${MEASURED} ticks · ${perTick.toFixed(3)} B/tick fuera de eventos · ` +
    `${events} eventos a ${perEvent.toFixed(0)} B`,
);
const top = [...hot].sort((a, b) => b[1] - a[1]).slice(0, 5);
for (const [where, bytes] of top) console.log(`  ${(bytes / MEASURED).toFixed(3)} B/tick  ${where}`);
if (perTick > MAX_BYTES_PER_TICK || perEvent > MAX_BYTES_PER_EVENT) {
  console.error(`alloc-check: supera ${MAX_BYTES_PER_TICK} B/tick o ${MAX_BYTES_PER_EVENT} B/evento`);
  process.exit(1);
}
console.log('alloc-check: ok');
