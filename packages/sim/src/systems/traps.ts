// Grafo de componentes (ADR 0005): cada tick, los sensores leen el mundo y la señal recorre los cables en orden
// topológico. Señales booleanas; varias entradas en un puerto se combinan con O. La cuerda es un disparo y
// rearmar; la batería, una carga que gastan los eléctricos por cada tick activo. Los actuadores emiten
// `trap.fired` con la causa encadenada desde el sensor y actúan en el mundo (trap-actuators.ts: caída, tajo, ruido, cal).
// Toca: zombies y jugador (pisan; los zombies caen y se cortan), luz y calendario (fotocélula), fields (sonido),
// mycelium (cal), luz (foco) y la Crónica. Una prueba de día (`trapTest`) deja en `counter` del sensor los ticks
// que se da por activado y en `cause` el `trap.tested`.
import { isNightAt } from '../core/calendar';
import type { TickCtx } from '../tick';
import { cellOf, fieldScratch } from '../world/fields';
import { PORT_POWER, WHO_NONE, WHO_PLAYER, WHO_TEST, type Traps } from '../world/traps';
import { BEHAVIOR, trapScratch, type TrapScratch } from '../world/traps-graph';
import { NO_EVENT, type World } from '../world/world';
import { anyOpenPit, fallIntoPits, light, pulseSpeaker, slash, spray, TRAP_HIT } from './trap-actuators';

export const TRAP_EVENTS = {
  /** actors: [tipo de componente, tile]; cause: null. */
  placed: 'trap.placed',
  /** actors: [tipo de origen, tipo de destino, puerto]; cause: null. */
  wired: 'trap.wired',
  /** actors: [tipo de componente, tile]; cause: null. */
  removed: 'trap.removed',
  /** actors: [tipo de componente, tile]; cause: null. */
  rearmed: 'trap.rearmed',
  /** actors: [tipo de sensor, tile]; cause: null. La prueba de día del jugador. */
  tested: 'trap.tested',
  /** actors: [tipo de la batería, tile]; cause: lo que la estaba gastando. */
  drained: 'trap.drained',
  /** actors: [tipo de sensor, tile, quién (WHO_*)]; cause: null, o el `trap.tested` si es una prueba (WHO_TEST). */
  sensed: 'trap.sensed',
  /** actors: [tipo de actuador, tile]; cause: el sensor (o lo que encendió la cadena). */
  fired: 'trap.fired',
  /** actors: [tipo de actuador, tipo de zombie, tile, HIT]; cause: el disparo. Lo emite trap-actuators.ts. */
  hit: TRAP_HIT,
  /** actors: [motivo (TRAP_REJECT)]; cause: null. */
  rejected: 'trap.rejected',
} as const;

const B = BEHAVIOR;
const causeOrNull = (c: number): number | null => (c === NO_EVENT ? null : c);

/** Gasta `amount` de la primera batería con carga cableada al puerto power de `n`; 0 si no hay ninguna. */
function draw(t: Traps, s: TrapScratch, ctx: TickCtx, n: number, amount: number, width: number): number {
  const end = s.inStart[n + 1] ?? 0;
  for (let j = s.inStart[n] ?? 0; j < end; j++) {
    const w = s.inWire[j] ?? 0;
    if (t.wirePort[w] !== PORT_POWER) continue;
    const b = t.wireFrom[w] ?? 0;
    const left = t.charge[b] ?? 0;
    if (left <= 0) continue;
    const after = Math.max(0, left - amount);
    t.charge[b] = after;
    if (after === 0) {
      const tile = (t.y[b] ?? 0) * width + (t.x[b] ?? 0);
      ctx.emit({
        type: TRAP_EVENTS.drained,
        actors: [t.kind[b] ?? 0, tile],
        cause: causeOrNull(t.cause[n] ?? NO_EVENT),
      });
    }
    return 1;
  }
  return 0;
}

/** Marca en `s.who` la fila cuya casilla pisa cada agente: el jugador primero, luego los zombies en orden de fila. */
function sense(world: World, s: TrapScratch, width: number, height: number): void {
  s.who.fill(WHO_NONE);
  const p = world.player;
  mark(s, Math.floor(p.x), Math.floor(p.y), width, height, WHO_PLAYER);
  const z = world.zombies.agents;
  for (let i = 0; i < z.count; i++) {
    mark(s, Math.floor(z.x[i] ?? 0), Math.floor(z.y[i] ?? 0), width, height, 1 + (z.kind[i] ?? 0));
  }
}

function mark(s: TrapScratch, tx: number, ty: number, width: number, height: number, who: number): void {
  if (tx < 0 || ty < 0 || tx >= width || ty >= height) return;
  const row = (s.tileNode[ty * width + tx] ?? 0) - 1;
  if (row >= 0 && s.who[row] === WHO_NONE) s.who[row] = who;
}

export function updateTraps(world: World, ctx: TickCtx): void {
  const t = world.traps;
  if (t.count === 0) return;
  const content = ctx.content;
  const s = trapScratch(t, content);
  const width = content.terrain.width;
  sense(world, s, width, content.terrain.height);
  const night = isNightAt(world.tick, content.config);
  const lit = fieldScratch(world.fields).light;
  for (let k = 0; k < t.count; k++) {
    const n = s.order[k] ?? 0;
    evaluate(world, ctx, t, s, n, night, lit, width);
  }
  if (anyOpenPit(t, s)) fallIntoPits(world, ctx, s); // tras el grafo: cae también quien lo pisa al abrirse
}

function evaluate(
  world: World,
  ctx: TickCtx,
  t: Traps,
  s: TrapScratch,
  n: number,
  night: boolean,
  lit: Float32Array,
  width: number,
): void {
  // Entradas: O de los cables de cada puerto; la causa es la más reciente de las entradas activas (los ids crecen):
  // lo último que pasó es lo que hizo subir la señal.
  let in0 = 0;
  let in1 = 0;
  let inCause = NO_EVENT;
  const end = s.inStart[n + 1] ?? 0;
  for (let j = s.inStart[n] ?? 0; j < end; j++) {
    const w = s.inWire[j] ?? 0;
    const port = t.wirePort[w] ?? 0;
    if (port === PORT_POWER) continue;
    const from = t.wireFrom[w] ?? 0;
    if (t.out[from] !== 1) continue;
    if (port === 0) in0 = 1;
    else in1 = 1;
    const c = t.cause[from] ?? NO_EVENT;
    if (c !== NO_EVENT && (inCause === NO_EVENT || c > inCause)) inCause = c;
  }
  const kind = t.kind[n] ?? 0;
  const behavior = s.behavior[kind] ?? 0;
  const cost = s.draw[kind] ?? 0;
  const prevOut = t.out[n] ?? 0;
  const rising0 = in0 === 1 && ((t.inPrev[n] ?? 0) & 1) === 0;
  const tile = (t.y[n] ?? 0) * width + (t.x[n] ?? 0);
  let out = 0;
  switch (behavior) {
    case B['pressure-plate']:
    case B.tripwire: {
      const test = (t.counter[n] ?? 0) > 0;
      const who = test ? WHO_TEST : (s.who[n] ?? WHO_NONE);
      t.counter[n] = 0;
      if (t.armed[n] === 1 && who !== WHO_NONE) {
        t.armed[n] = 0;
        out = 1;
        const cause = test ? causeOrNull(t.cause[n] ?? NO_EVENT) : null;
        t.cause[n] = ctx.emit({ type: TRAP_EVENTS.sensed, actors: [kind, tile, who], cause });
      }
      break;
    }
    case B.photocell: {
      const left = t.counter[n] ?? 0;
      if (left > 0) t.counter[n] = left - 1; // tapada a mano en una prueba de día
      const dark =
        left > 0 || (night && (lit[cellOf(world.fields, t.x[n] ?? 0, t.y[n] ?? 0)] ?? 0) < (s.darkBelow[kind] ?? 0));
      out = dark ? draw(t, s, ctx, n, cost, width) : 0;
      if (out === 1 && prevOut === 0) {
        const cause = left > 0 ? causeOrNull(t.cause[n] ?? NO_EVENT) : null;
        const who = left > 0 ? WHO_TEST : WHO_NONE;
        t.cause[n] = ctx.emit({ type: TRAP_EVENTS.sensed, actors: [kind, tile, who], cause });
      }
      break;
    }
    case B.timer: {
      let fire = 0;
      if (((s.wired[n] ?? 0) & 1) !== 0) {
        const left = t.counter[n] ?? 0;
        if (left > 0) {
          t.counter[n] = left - 1;
          if (left === 1) fire = 1;
        }
        if (rising0 && t.counter[n] === 0) {
          t.counter[n] = s.delay[kind] ?? 1;
          t.cause[n] = inCause;
        }
      } else {
        const beat = (t.counter[n] ?? 0) + 1;
        t.counter[n] = beat >= (s.period[kind] ?? 1) ? 0 : beat;
        if (t.counter[n] === 0) fire = 1;
      }
      out = fire === 1 ? draw(t, s, ctx, n, cost, width) : 0;
      break;
    }
    case B.and:
    case B.or:
    case B.not: {
      const want = behavior === B.and ? in0 & in1 : behavior === B.or ? in0 | in1 : 1 - in0;
      out = want === 1 ? draw(t, s, ctx, n, cost, width) : 0;
      if (out === 1 && prevOut === 0 && inCause !== NO_EVENT) t.cause[n] = inCause;
      break;
    }
    case B.pit:
    case B.blade: {
      let fired = 0;
      if (rising0 && t.armed[n] === 1) {
        t.armed[n] = 0;
        fired = 1;
        // El disparo es la causa de lo que haga (caídas, tajos) y de lo que cuelgue de su salida.
        t.cause[n] = ctx.emit({ type: TRAP_EVENTS.fired, actors: [kind, tile], cause: causeOrNull(inCause) });
        if (behavior === B.blade) slash(world, ctx, s, n, t.cause[n] ?? NO_EVENT);
      }
      // El foso queda abierto hasta rearmarlo; la cuchilla da un golpe y queda caída.
      out = behavior === B.pit ? 1 - (t.armed[n] ?? 0) : fired;
      break;
    }
    case B.speaker:
    case B['lime-sprayer']: {
      out = in0 === 1 ? draw(t, s, ctx, n, cost, width) : 0;
      if (out === 1 && prevOut === 0) {
        t.cause[n] = ctx.emit({ type: TRAP_EVENTS.fired, actors: [kind, tile], cause: causeOrNull(inCause) });
      }
      if (out === 1) {
        if (behavior === B.speaker) pulseSpeaker(world, ctx, s, n, prevOut === 0);
        else spray(world, ctx, s, n);
      }
      break;
    }
    case B.spotlight: {
      out = in0 === 1 ? draw(t, s, ctx, n, cost, width) : 0;
      if (out === 1 && prevOut === 0) {
        t.cause[n] = ctx.emit({ type: TRAP_EVENTS.fired, actors: [kind, tile], cause: causeOrNull(inCause) });
      }
      if (out !== prevOut) light(world, s, n, out);
      break;
    }
    default:
      break; // batería: no da señal, solo carga por su puerto power
  }
  t.out[n] = out;
  t.inPrev[n] = in0 | (in1 << 1);
}
