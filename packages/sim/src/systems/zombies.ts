// Errantes: deriva hacia el micelio, investiga lo que oye o huele, persigue lo que ve y sigue al rebaño.
// Toca: fields (lee sonido, olor, esporas y luz), el jugador (lo ven y lo persiguen) y la Crónica, con
// eventos agregados por causa: «N errantes acuden al silbido» en vez de una línea por zombie.
// Memoria corta: memX/memY es el punto de interés y memT cuándo se refrescó; caduca a los `memoryTicks`.
// memC es la causa del recuerdo: la pone el sonido, el rebaño la copia, la vista y el olfato la conservan
// y la deriva la borra. Es lo que la regla de horda (horde.ts) agrupa.
// Los gritones (kind 1) usan esta misma máquina; su grito lo emite griton.ts.
import { wallsBetweenTiles } from '../core/line-of-sight';
import { queryNear, rebuildSpatialHash } from '../core/spatial-hash';
import type { TickCtx } from '../tick';
import { cellOf, fieldScratch } from '../world/fields';
import { NO_EVENT, type World } from '../world/world';
import { ZKIND, ZSTATE, zombieScratch } from '../world/zombies';
import { loudestFrom } from './fields-query';
import { isNight } from './rest';
import { gradientStep, pulseCause, seedZombies } from './zombies-sense';
import { solidAtSub, SUB, treeLayers, type TreeLayers } from '../world/trees';

export const ZOMBIE_EVENTS = {
  spawned: 'zombies.spawned',
  /** actors: [cuántos]; cause: el evento que hizo el ruido. */
  heard: 'zombies.heard',
  smelled: 'zombies.smelled',
  sighted: 'zombies.sighted',
  herded: 'zombies.herded',
} as const;

export function updateZombies(world: World, ctx: TickCtx): void {
  const z = world.zombies;
  if (z.seeded === 0) seedZombies(world, ctx, ZOMBIE_EVENTS.spawned);
  const t = z.agents;
  if (t.count === 0) return;
  const content = ctx.content;
  const e = content.zombies.errante;
  const terrain = treeLayers(world.trees, content); // blocked vivo: un árbol talado ya no tapa
  const s = zombieScratch(t, content);
  rebuildSpatialHash(s.grid, t);

  const f = world.fields;
  const p = world.player;
  const tick = world.tick;
  const night = isNight(tick, ctx);
  const playerLit = (fieldScratch(f).light[cellOf(f, p.x, p.y)] ?? 0) >= e.nightSightLight;
  const playerVisible = p.sleeping === 0 && (!night || playerLit);
  const sight2 = e.sightTiles * e.sightTiles;
  const ptx = Math.floor(p.x) | 0;
  const pty = Math.floor(p.y) | 0;
  const arrive2 = e.arriveTiles * e.arriveTiles;
  const gritonNose = content.zombies.griton.smell;
  const heard = s.heard;
  heard.fill(0);
  let smelled = 0;
  let sighted = 0;
  let herded = 0;

  // Sentidos y transiciones. Prioridad: ver > oír > oler > rebaño; la memoria caduca al final.
  // A las funciones solo se pasan filas, enteros y arrays: un double suelto se encaja en cada llamada.
  for (let i = 0; i < t.count; i++) {
    const x = t.x[i] ?? 0;
    const y = t.y[i] ?? 0;
    const prev = t.state[i] ?? 0;
    if (prev >= ZSTATE.stunned) continue; // aturdido o derribado: ni ve ni oye hasta que combat.ts lo levante
    // Tras un agarrón (grab.ts) ignora al jugador: ni lo ve, ni acude al ruido, ni sigue su olor; sí se agrupa.
    const calm = (t.calm[i] ?? 0) > tick;
    const dx = p.x - x;
    const dy = p.y - y;
    const tx = Math.floor(x) | 0;
    const ty = Math.floor(y) | 0;
    if (
      !calm &&
      playerVisible &&
      dx * dx + dy * dy <= sight2 &&
      wallsBetweenTiles(terrain, tx, ty, ptx, pty, 1) === 0
    ) {
      t.memX[i] = p.x;
      t.memY[i] = p.y;
      t.memT[i] = tick;
      t.state[i] = ZSTATE.chase;
      if (prev !== ZSTATE.chase) sighted++;
      continue;
    }
    if (prev === ZSTATE.chase) t.state[i] = ZSTATE.investigate; // lo perdió de vista: va a donde lo vio
    s.at[0] = x;
    s.at[1] = y;
    if (!calm && f.soundCount > 0 && (loudestFrom(world, content, s.at, s.loud)[0] ?? 0) >= e.hearing) {
      const row = s.loud[1] ?? 0;
      t.memX[i] = f.soundX[row] ?? x;
      t.memY[i] = f.soundY[row] ?? y;
      t.memT[i] = tick;
      t.memC[i] = causeRef(f.soundCause[row] ?? NO_EVENT);
      t.state[i] = ZSTATE.investigate;
      if (prev === ZSTATE.drift || prev === ZSTATE.herd) heard[row] = (heard[row] ?? 0) + 1;
      continue;
    }
    const state = t.state[i] ?? 0;
    const mx = (t.memX[i] ?? 0) - x;
    const my = (t.memY[i] ?? 0) - y;
    const arrived = state !== ZSTATE.drift && mx * mx + my * my <= arrive2;
    // El Gritón rastrea un olor más débil que el Errante: tarde o temprano da con la granja y la ve. Se compara dos
    // veces en vez de elegir el umbral con un ternario: elegir entre dos doubles de content los encaja.
    const scent = f.smell[cellOf(f, x, y)] ?? 0;
    const smells = t.kind[i] === ZKIND.griton ? scent >= gritonNose : scent >= e.smell;
    if (!calm && (state === ZSTATE.drift || arrived) && smells) {
      gradientStep(f.smell, f, t, i, s.step);
      t.memX[i] = s.step[0] ?? x;
      t.memY[i] = s.step[1] ?? y;
      t.memT[i] = tick;
      t.state[i] = ZSTATE.investigate;
      if (state === ZSTATE.drift) smelled++;
      continue;
    }
    if (state === ZSTATE.drift) {
      const n = queryNear(s.grid, t, i, e.herdTiles, s.near);
      for (let k = 0; k < n; k++) {
        const j = s.near[k] ?? 0;
        const sj = t.state[j] ?? 0;
        if (sj !== ZSTATE.investigate && sj !== ZSTATE.chase) continue;
        // Copia el objetivo y su edad: un rebaño no refresca la memoria, así que se disuelve solo.
        t.memX[i] = t.memX[j] ?? x;
        t.memY[i] = t.memY[j] ?? y;
        t.memT[i] = t.memT[j] ?? tick;
        t.memC[i] = t.memC[j] ?? 0;
        t.state[i] = ZSTATE.herd;
        herded++;
        break;
      }
      continue;
    }
    if (tick - (t.memT[i] ?? 0) > e.memoryTicks) {
      t.state[i] = ZSTATE.drift;
      t.memC[i] = 0;
    }
  }

  moveZombies(world, ctx);

  for (let row = 0; row < f.soundCount; row++) {
    const count = heard[row] ?? 0;
    if (count > 0) ctx.emit({ type: ZOMBIE_EVENTS.heard, actors: [count], cause: pulseCause(f, row) });
  }
  if (sighted > 0) ctx.emit({ type: ZOMBIE_EVENTS.sighted, actors: [sighted], cause: null });
  if (smelled > 0) ctx.emit({ type: ZOMBIE_EVENTS.smelled, actors: [smelled], cause: null });
  if (herded > 0) ctx.emit({ type: ZOMBIE_EVENTS.herded, actors: [herded], cause: null });
}

/** `memC` guarda id + 1 para que 0 (el valor de una fila nueva) signifique «sin causa». */
export function causeRef(eventId: number): number {
  return eventId === NO_EVENT ? 0 : eventId + 1;
}

/** Movimiento en curso de un zombie: [x, y, nx, ny, vx, vy, pvx, pvy]; collide lee y deja nx, ny, vx, vy. */
const MOVE = new Float64Array(8);

/**
 * Sólidos: cada eje por separado, en enteros de 1/16 de tile (`| 0`), contra la huella de cada cosa y no contra la
 * casilla entera; si algo se alzó donde está, no lo retiene. Quien merodea rebota; quien va a algo (investiga o
 * persigue) resbala: el eje que choca pasa su velocidad al otro, hacia donde se movía el tick anterior (si no, hacia
 * donde va; si iba recto, a un lado fijo por agente). Si el resbale también choca (una esquina), guarda el sentido
 * contrario y el tick siguiente prueba el otro lado: así rodea el tronco, el muñón o la casa sin pathfinding.
 */
function collide(layers: TreeLayers, i: number, wander: boolean, width: number, height: number): void {
  const x = MOVE[0] ?? 0;
  const y = MOVE[1] ?? 0;
  let nx = MOVE[2] ?? 0;
  let ny = MOVE[3] ?? 0;
  let vx = MOVE[4] ?? 0;
  let vy = MOVE[5] ?? 0;
  const pvx = MOVE[6] ?? 0;
  const pvy = MOVE[7] ?? 0;
  const sy = (y * SUB) | 0;
  if (solidAtSub(layers, (x * SUB) | 0, sy) !== 0) return;
  const speed = Math.sqrt(vx * vx + vy * vy);
  let slidY = false;
  if (solidAtSub(layers, (nx * SUB) | 0, sy) !== 0) {
    nx = x;
    if (wander) {
      vx = -vx;
    } else {
      const side = pvy !== 0 ? pvy : vy;
      vy = (side > 0 || (side === 0 && (i & 1) === 0) ? 1 : -1) * speed; // signo entero: sin elegir doubles
      vx = 0;
      ny = y + vy;
      if (ny < 0 || ny >= height) ny = y;
      slidY = true;
    }
  }
  if (solidAtSub(layers, (nx * SUB) | 0, (ny * SUB) | 0) !== 0) {
    ny = y;
    if (wander || slidY) {
      vy = -vy;
    } else {
      const side = pvx !== 0 ? pvx : vx;
      vx = (side > 0 || (side === 0 && (i & 1) === 0) ? 1 : -1) * speed;
      vy = 0;
      nx = x + vx;
      if (nx < 0 || nx >= width || solidAtSub(layers, (nx * SUB) | 0, sy) !== 0) {
        nx = x;
        vx = -vx;
      }
    }
  }
  MOVE[2] = nx;
  MOVE[3] = ny;
  MOVE[4] = vx;
  MOVE[5] = vy;
}

/** Resolución del giro aleatorio al derivar: pasos por lado. */
const TURN_STEPS = 1024;

/**
 * Velocidad según el estado e integración; los bordes del mapa y todo lo sólido (muros, muñones, muebles, troncos
 * en pie y la puerta cerrada) rebotan; los arbustos no. Lo sólido del tile donde ya está no lo retiene, como al jugador.
 */
function moveZombies(world: World, ctx: TickCtx): void {
  const t = world.zombies.agents;
  const layers = treeLayers(world.trees, ctx.content);
  const f = world.fields;
  const e = ctx.content.zombies.errante;
  const { width, height } = ctx.content.terrain;
  const s = zombieScratch(t, ctx.content);
  const rng = ctx.rng.for('zombies');
  // Quien persigue no se para a merodear: se acerca hasta el contacto, donde agarra (grab.ts).
  const arrive = e.arriveTiles;
  const contact = ctx.content.combat.grab.contactTiles;
  for (let i = 0; i < t.count; i++) {
    const x = t.x[i] ?? 0;
    const y = t.y[i] ?? 0;
    const state = t.state[i] ?? 0;
    if (state >= ZSTATE.stunned) continue; // inmovilizado: no se mueve
    let vx = t.vx[i] ?? 0;
    let vy = t.vy[i] ?? 0;
    // La del tick anterior: si venía resbalando, sigue hacia el mismo lado (si no, oscilaría junto al tronco).
    const pvx = vx;
    const pvy = vy;
    let wander = state === ZSTATE.drift;
    if (!wander) {
      const mx = (t.memX[i] ?? 0) - x;
      const my = (t.memY[i] ?? 0) - y;
      const d = Math.sqrt(mx * mx + my * my);
      if (d > (state === ZSTATE.chase ? contact : arrive)) {
        const speed = state === ZSTATE.chase ? e.chaseSpeed : e.investigateSpeed;
        vx = (mx / d) * speed;
        vy = (my / d) * speed;
      } else {
        wander = true; // llegó: merodea
      }
    }
    if (wander) {
      let lure = 0;
      if (state === ZSTATE.drift) {
        gradientStep(f.spores, f, t, i, s.step);
        lure = s.step[2] ?? 0;
      }
      if (lure > e.sporeLure) {
        // El micelio atrae: deriva hacia la celda vecina con más esporas.
        const gx = (s.step[0] ?? x) - x;
        const gy = (s.step[1] ?? y) - y;
        const g = Math.sqrt(gx * gx + gy * gy) || 1;
        vx = (gx / g) * e.driftSpeed;
        vy = (gy / g) * e.driftSpeed;
      } else {
        // nextInt devuelve un entero pequeño (Smi); nextFloat devolvería un double encajado en cada llamada.
        const turn = (rng.nextInt(TURN_STEPS * 2 + 1) - TURN_STEPS) / TURN_STEPS;
        const heading = Math.atan2(vy, vx) + turn * e.driftTurn;
        vx = Math.cos(heading) * e.driftSpeed;
        vy = Math.sin(heading) * e.driftSpeed;
      }
    }
    let nx = x + vx;
    let ny = y + vy;
    if (nx < 0 || nx >= width) {
      vx = -vx;
      nx = x;
    }
    if (ny < 0 || ny >= height) {
      vy = -vy;
      ny = y;
    }
    // Sólidos: fuera del bucle (collide), por el presupuesto de inlining de V8; los doubles viajan en MOVE.
    MOVE[0] = x;
    MOVE[1] = y;
    MOVE[2] = nx;
    MOVE[3] = ny;
    MOVE[4] = vx;
    MOVE[5] = vy;
    MOVE[6] = pvx;
    MOVE[7] = pvy;
    collide(layers, i, wander, width, height);
    nx = MOVE[2] ?? x;
    ny = MOVE[3] ?? y;
    vx = MOVE[4] ?? 0;
    vy = MOVE[5] ?? 0;
    t.x[i] = nx;
    t.y[i] = ny;
    t.vx[i] = vx;
    t.vy[i] = vy;
  }
}
