// `pnpm bench:alloc`: asignaciones sostenidas del tick (presupuesto: 0 B/tick, PERF-BUDGETS).
// Usa el muestreo de heap de V8 (inspector) y atribuye cada muestra al archivo de la función que
// reserva: cuenta lo reservado en código de packages/sim/src. Medir heapUsed tenía ±25 KB de ruido
// (GC, JIT, el propio inspector); y buscar `tick` en la pila falla cuando V8 lo inlinea.
// Lo que reserva `emit` (el registro de cada evento) se informa aparte: es diseño, no fuga.
// Dos escenarios (2.7e2d). «lejos»: el jugador se va del mapa y nadie lo alcanza (deriva, olor, rebaño); hay pocos
// eventos y se exige el presupuesto por hora. «al alcance»: se queda quieto en la granja (persecución, agarrón,
// mordisco, grito); hay miles de eventos, y el literal `{ type, actors: [...], cause }` de cada uno lo reserva quien
// emite, así que el perfil se lo atribuye a esa función. Ahí se exige lo que reserva la sim en total por evento:
// una fuga por tick lo dispara igual (100 B/tick son ~800 B más por evento con ~15.000 eventos).
import { Session } from 'node:inspector/promises';
import { CONTENT } from '@barbecho/content';
import { applyCommand, createCtx, createWorld, tick, ticksPerHour } from '@barbecho/sim';

/**
 * Fijos en ticks, no en días: el JIT de V8 calienta por llamadas a `tick`, no por pasadas horarias.
 * Con 50 días de 3.600 ticks a veces se medía farm sin optimizar del todo (bimodal, ~0,6 B/tick).
 * 360.000 y no 300.000: con seed 7 el primer nodo de micelio brota en el tick 334.801; si cae dentro de
 * la medida, la rama de zombies que sigue esporas se estrena ahí, V8 desoptimiza y se cuentan ~1,2 KB/hora
 * de código sin optimizar que no son sostenidos. 720.000 desde 2.7e2d: el resbale de los zombies en una esquina
 * (collide) es raro y con 360.000 se estrenaba dentro de la medida (~1 KB/hora; con 720.000, nada).
 */
const WARMUP = 720_000;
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
 * Al alcance: todo lo que reserva la sim por evento (registro ~180 B, literal ~112 B y lo demás). Medido en 2.7e2d:
 * 310–323 B con 6.000–14.500 eventos.
 */
const MAX_SIM_BYTES_PER_EVENT = 384;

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

/** Mide un escenario; devuelve true si cabe en el presupuesto (por hora, o por evento si `perEvent`). */
async function measure(name: string, intent: { dx: number; dy: number }, perEvent: boolean): Promise<boolean> {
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
  const perHour = tickBytes / hours;
  const record = events === 0 ? 0 : emitBytes / events;
  const total = events === 0 ? 0 : (tickBytes + emitBytes) / events;
  console.log(
    `alloc-check ${name}: ${MEASURED} ticks · ${perHour.toFixed(0)} B/hora de juego (${(tickBytes / MEASURED).toFixed(3)} ` +
      `B/tick) fuera de emit · ${events} eventos a ${record.toFixed(0)} B de registro, ${total.toFixed(0)} B de sim en total`,
  );
  const top = [...hot].sort((a, b) => b[1] - a[1]).slice(0, 5);
  for (const [where, bytes] of top) console.log(`  ${(bytes / hours).toFixed(1)} B/hora  ${where}`);
  const budget = perEvent ? total <= MAX_SIM_BYTES_PER_EVENT : perHour <= MAX_BYTES_PER_HOUR;
  return budget && record <= MAX_BYTES_PER_EVENT;
}

const away = await measure('lejos', { dx: 0.6, dy: -0.8 }, false);
const near = await measure('al alcance', { dx: 0, dy: 0 }, true);
session.disconnect();
if (!away || !near) {
  console.error(
    `alloc-check: lejos > ${MAX_BYTES_PER_HOUR} B/hora, al alcance > ${MAX_SIM_BYTES_PER_EVENT} B de sim por evento ` +
      `o un registro > ${MAX_BYTES_PER_EVENT} B`,
  );
  process.exit(1);
}
console.log('alloc-check: ok');
