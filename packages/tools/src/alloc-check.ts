// `pnpm bench:alloc`: asignaciones del tick sostenidas durante 1.000 ticks (presupuesto: 0 B).
// Mide heapUsed sin GC entre medio (lo reservado) y tras un GC (lo retenido).
import { CONTENT } from '@barbecho/content';
import { applyCommand, createCtx, createWorld, tick } from '@barbecho/sim';

const TICKS = 1000;
/** Con menos, el código aún sin optimizar de V8 reserva ~150 B/tick que no son del tick. */
const WARMUP = 50_000;
/** Coste fijo de medir (~3,7 KB, igual a 1.000 que a 10.000 ticks); por encima, algo crea objetos por tick. */
const MARGIN_BYTES = 8192;

const gc = (globalThis as { gc?: () => void }).gc;
if (gc === undefined) {
  console.error('alloc-check: hace falta --expose-gc');
  process.exit(1);
}

const world = createWorld(7);
const ctx = createCtx(world, CONTENT);
applyCommand(world, { type: 'setMoveIntent', dx: 0.6, dy: 0.8 });
// Calentamiento: que V8 optimice el tick antes de medir.
for (let i = 0; i < WARMUP; i++) tick(world, ctx);

gc();
const before = process.memoryUsage().heapUsed;
for (let i = 0; i < TICKS; i++) tick(world, ctx);
const allocated = process.memoryUsage().heapUsed - before;
gc();
const retained = process.memoryUsage().heapUsed - before;

const perTick = Math.max(0, allocated) / TICKS;
console.log(
  `alloc-check: ${TICKS} ticks · reservado ${allocated} B (${perTick.toFixed(1)} B/tick) · retenido ${retained} B`,
);
if (allocated > MARGIN_BYTES || retained > MARGIN_BYTES) {
  console.error(`alloc-check: supera el margen de ${MARGIN_BYTES} B; algo crea objetos dentro del tick`);
  process.exit(1);
}
console.log('alloc-check: ok');
