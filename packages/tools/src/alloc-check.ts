// `pnpm bench:alloc`: asignaciones sostenidas del tick (presupuesto: 0 B/tick, PERF-BUDGETS).
// Usa el muestreo de heap de V8 (inspector) y atribuye cada muestra al archivo de la función que
// reserva: cuenta lo reservado en código de packages/sim/src. Medir heapUsed tenía ±25 KB de ruido
// (GC, JIT, el propio inspector); y buscar `tick` en la pila falla cuando V8 lo inlinea.
// Lo que reserva `emit` (objeto + actores por evento) se informa aparte: es diseño, no fuga.
import { Session } from 'node:inspector/promises';
import { CONTENT } from '@barbecho/content';
import { applyCommand, createCtx, createWorld, tick, ticksPerHour } from '@barbecho/sim';

/**
 * Fijos en ticks, no en días: el JIT de V8 calienta por llamadas a `tick`, no por pasadas horarias.
 * Con 50 días de 3.600 ticks a veces se medía farm sin optimizar del todo (bimodal, ~0,6 B/tick).
 * 360.000 y no 300.000: con seed 7 el primer nodo de micelio brota en el tick 334.801; si cae dentro de
 * la medida, la rama de zombies que sigue esporas se estrena ahí, V8 desoptimiza y se cuentan ~1,2 KB/hora
 * de código sin optimizar que no son sostenidos.
 */
const WARMUP = 360_000;
const MEASURED = 120_000;
/** Bytes por muestra del perfilador: pequeño para no perder asignaciones sueltas. */
const SAMPLING_INTERVAL = 32;
/**
 * Por hora de juego, no por tick: lo que queda son doubles que V8 encaja (HeapNumber) en código
 * horario (calendarAt, tiradas de rng, pasada de farm), nunca objetos propios; por tick depende
 * de ticksPerDay. Medido: 190 B/hora en la 1.2 (días de 6.000 ticks), ~155 con días de 3.600.
 * Un objeto por tick serían ~100 B/tick, miles por hora.
 */
const MAX_BYTES_PER_HOUR = 250;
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

const hours = MEASURED / ticksPerHour(CONTENT.config.ticksPerDay);
const perTick = tickBytes / MEASURED;
const perHour = tickBytes / hours;
const perEvent = events === 0 ? 0 : emitBytes / events;
console.log(
  `alloc-check: ${MEASURED} ticks · ${perHour.toFixed(0)} B/hora de juego (${perTick.toFixed(3)} B/tick) ` +
    `fuera de eventos · ${events} eventos a ${perEvent.toFixed(0)} B`,
);
const top = [...hot].sort((a, b) => b[1] - a[1]).slice(0, 5);
for (const [where, bytes] of top) console.log(`  ${(bytes / hours).toFixed(1)} B/hora  ${where}`);
if (perHour > MAX_BYTES_PER_HOUR || perEvent > MAX_BYTES_PER_EVENT) {
  console.error(`alloc-check: supera ${MAX_BYTES_PER_HOUR} B/hora de juego o ${MAX_BYTES_PER_EVENT} B/evento`);
  process.exit(1);
}
console.log('alloc-check: ok');
