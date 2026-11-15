// `pnpm bench:alloc`: asignaciones sostenidas del tick (presupuesto: 0 B/tick, PERF-BUDGETS).
// "Sostenidas" = pendiente entre dos ventanas (1 día y 5 días de juego): así no cuentan los costes
// únicos de V8 (compilar el camino de un evento nuevo, ~17 KB) y sí lo que crece con cada tick.
// Los eventos sí reservan (un objeto por emit) y son pocos por día: de ahí el margen de 1 B/tick.
import { CONTENT } from '@barbecho/content';
import { applyCommand, createCtx, createWorld, tick } from '@barbecho/sim';

/** Con menos, el código aún sin optimizar de V8 reserva ~150 B/tick que no son del tick. */
const WARMUP = 50_000;
const SHORT = CONTENT.config.ticksPerDay;
const LONG = CONTENT.config.ticksPerDay * 5;
const MAX_BYTES_PER_TICK = 1;
/** Lo retenido tras un GC al final de la ventana larga: por encima, algo se acumula en el estado. */
const MAX_RETAINED = 16_384;

const gc = (globalThis as { gc?: () => void }).gc;
if (gc === undefined) {
  console.error('alloc-check: hace falta --expose-gc');
  process.exit(1);
}

const world = createWorld(7);
const ctx = createCtx(world, CONTENT);
applyCommand(world, { type: 'setMoveIntent', dx: 0.6, dy: 0.8 });
for (let i = 0; i < WARMUP; i++) tick(world, ctx);

function window(ticks: number, collect: () => void): { allocated: number; retained: number } {
  collect();
  const before = process.memoryUsage().heapUsed;
  for (let i = 0; i < ticks; i++) tick(world, ctx);
  const allocated = process.memoryUsage().heapUsed - before;
  collect();
  return { allocated, retained: process.memoryUsage().heapUsed - before };
}

const short = window(SHORT, gc);
const long = window(LONG, gc);
const perTick = Math.max(0, (long.allocated - short.allocated) / (LONG - SHORT));
console.log(
  `alloc-check: ${SHORT} y ${LONG} ticks · reservado ${short.allocated} / ${long.allocated} B · ` +
    `sostenido ${perTick.toFixed(2)} B/tick · retenido ${long.retained} B`,
);
if (perTick > MAX_BYTES_PER_TICK || long.retained > MAX_RETAINED) {
  console.error(
    `alloc-check: supera ${MAX_BYTES_PER_TICK} B/tick o ${MAX_RETAINED} B retenidos; algo crea objetos dentro del tick`,
  );
  process.exit(1);
}
console.log('alloc-check: ok');
