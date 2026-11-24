// `pnpm bench:alloc`: asignaciones sostenidas del tick (presupuesto: 0 B/tick, PERF-BUDGETS).
// Usa el muestreo de heap de V8 (inspector) y atribuye cada muestra al archivo de la función que
// reserva: cuenta lo reservado en código de packages/sim/src. Medir heapUsed tenía ±25 KB de ruido
// (GC, JIT, el propio inspector); y buscar `tick` en la pila falla cuando V8 lo inlinea.
// Los eventos son diseño, no fuga: lo que reserva `emit` (el registro) se informa aparte, y el literal
// `{ type, actors: [...], cause }` que construye quien emite (y que el perfil atribuye a esa función) se
// descuenta por evento (EVENT_LITERAL_BYTES, 2.7e2d).
// Dos escenarios: el jugador se va del mapa (nadie lo alcanza: deriva, olor, rebaño) y el jugador se queda
// quieto en la granja, al alcance (persecución, agarrón, mordisco, grito).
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
/** Eventos: el registro que guarda `emit`, con margen; por encima, un emit está reservando de más. */
const MAX_BYTES_PER_EVENT = 256;
/**
 * Lo que reserva quien emite por cada evento, y que el perfil le atribuye a él: el literal
 * `{ type, actors, cause }` (48 B en x64 sin compresión de punteros) y su array de actores (64 B con dos).
 * Medido en 2.7e2d: 104–111 B por evento en updateZombies y updateGrab, que emiten uno por llamada.
 * Calibrarlo en un bucle no sirve: el JIT lo optimiza hasta no reservar casi nada.
 */
const EVENT_LITERAL_BYTES = 112;

type ProfileNode = {
  callFrame: { functionName: string; url: string };
  selfSize: number;
  children: ProfileNode[];
};
type Profile = { head: ProfileNode };

const session = new Session();
session.connect();

/** Muestrea lo que reserva `run`. Sin los dos flags, lo que muere joven (crear objetos por tick) no aparecería. */
async function sampled(run: () => void): Promise<Profile> {
  await session.post('HeapProfiler.startSampling', {
    samplingInterval: SAMPLING_INTERVAL,
    includeObjectsCollectedByMajorGC: true,
    includeObjectsCollectedByMinorGC: true,
  });
  run();
  return ((await session.post('HeapProfiler.stopSampling')) as { profile: Profile }).profile;
}

const SIM_SRC = '/packages/sim/src/';
const isSim = (n: ProfileNode): boolean => n.callFrame.url.includes(SIM_SRC);
const isEmit = (n: ProfileNode): boolean => n.callFrame.url.endsWith('/core/events.ts');

/** Mide un escenario; devuelve true si cabe en el presupuesto. */
async function measure(name: string, intent: { dx: number; dy: number }): Promise<boolean> {
  const world = createWorld(7, CONTENT);
  const ctx = createCtx(world, CONTENT);
  applyCommand(world, { type: 'setMoveIntent', ...intent });
  for (let i = 0; i < WARMUP; i++) tick(world, ctx);
  let events = 0;
  const profile = await sampled(() => {
    for (let i = 0; i < MEASURED; i++) {
      tick(world, ctx);
      events += ctx.events.length;
    }
  });
  let tickBytes = 0;
  let emitBytes = 0;
  const hot = new Map<string, number>();
  const walk = (n: ProfileNode): void => {
    if (n.selfSize > 0 && isSim(n)) {
      if (isEmit(n)) emitBytes += n.selfSize;
      else {
        tickBytes += n.selfSize;
        const where = `${n.callFrame.functionName || '(anónima)'} ${n.callFrame.url.split(SIM_SRC)[1] ?? ''}`;
        hot.set(where, (hot.get(where) ?? 0) + n.selfSize);
      }
    }
    for (const c of n.children) walk(c);
  };
  walk(profile.head);

  const hours = MEASURED / ticksPerHour(CONTENT.config.ticksPerDay);
  const ownBytes = Math.max(0, tickBytes - events * EVENT_LITERAL_BYTES);
  const perHour = ownBytes / hours;
  const perEvent = events === 0 ? 0 : emitBytes / events;
  console.log(
    `alloc-check ${name}: ${MEASURED} ticks · ${perHour.toFixed(0)} B/hora de juego (${(ownBytes / MEASURED).toFixed(3)} ` +
      `B/tick) fuera de eventos · ${events} eventos a ${perEvent.toFixed(0)} B + ${EVENT_LITERAL_BYTES} B de literal`,
  );
  const top = [...hot].sort((a, b) => b[1] - a[1]).slice(0, 5);
  for (const [where, bytes] of top) console.log(`  ${(bytes / hours).toFixed(1)} B/hora  ${where} (con literales)`);
  return perHour <= MAX_BYTES_PER_HOUR && perEvent <= MAX_BYTES_PER_EVENT;
}

const away = await measure('lejos', { dx: 0.6, dy: -0.8 });
const near = await measure('al alcance', { dx: 0, dy: 0 });
session.disconnect();
if (!away || !near) {
  console.error(`alloc-check: supera ${MAX_BYTES_PER_HOUR} B/hora de juego o ${MAX_BYTES_PER_EVENT} B/evento`);
  process.exit(1);
}
console.log('alloc-check: ok');
