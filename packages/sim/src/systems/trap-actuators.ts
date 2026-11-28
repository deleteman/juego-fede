// Lo que hacen los actuadores en el mundo (3.2): la cuchilla corta a quien está al alcance, el foso abierto se traga
// al zombie que lo pisa, el altavoz suena en el campo de sonido y el aspersor encala su radio. Cada efecto lleva la
// causa del disparo (`trap.fired`), así que la Crónica remonta del zombie muerto al sensor que lo empezó.
// El foco alumbra (una fuente del campo de luz con la causa de su disparo) y de noche atrae (zombies-lure.ts).
// Toca: zombies (daño por tipo, empuje), fields (ruido de cada golpe y del altavoz, luz del foco), mycelium (la cal)
// y la Crónica.
// El jugador no cae ni recibe tajos: ve su trampa (los humanos llegarán con su propia tarea).
import type { TickCtx } from '../tick';
import { addLight, emitSound, lightOf, removeLight } from '../world/fields';
import type { Traps } from '../world/traps';
import { BEHAVIOR, type TrapScratch } from '../world/traps-graph';
import type { World } from '../world/world';
import { applyHit, DAMAGE, HIT, hitOutcome, pushFrom } from './damage';
import { limeArea } from './mycelium';
import { pitFull } from './corpses';

/** actors: [tipo de actuador, tipo de zombie, tile del zombie, qué le pasa (HIT)]; cause: el `trap.fired`. */
export const TRAP_HIT = 'trap.hit';

/** Tajo de la cuchilla de la fila `n`: derriba (o remata) a cada zombie a su alcance y lo aparta de ella. */
export function slash(world: World, ctx: TickCtx, s: TrapScratch, n: number, cause: number): void {
  const t = world.traps;
  const kind = t.kind[n] ?? 0;
  const cx = (t.x[n] ?? 0) + 0.5;
  const cy = (t.y[n] ?? 0) + 0.5;
  const reach = s.reach[kind] ?? 0;
  const reach2 = reach * reach;
  const z = world.zombies.agents;
  const width = ctx.content.terrain.width;
  // De atrás adelante: el que muere se borra con swap-remove y el último ocupa su fila, ya visitado.
  for (let i = z.count - 1; i >= 0; i--) {
    const x = z.x[i] ?? 0;
    const y = z.y[i] ?? 0;
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > reach2) continue;
    const outcome = hitOutcome(z.state[i] ?? 0, DAMAGE.cut);
    const tile = Math.floor(y) * width + Math.floor(x);
    const id = ctx.emit({ type: TRAP_HIT, actors: [kind, z.kind[i] ?? 0, tile, outcome], cause });
    applyHit(world, ctx, i, outcome, id);
    if (outcome !== HIT.killed) pushFrom(world, ctx, i, cx, cy, s.pushTiles[kind] ?? 0);
    emitSound(world.fields, ctx.content.fields.sound, x, y, s.noise[kind] ?? 0, id);
  }
}

/** Un tick activo del altavoz de la fila `n`: suena al encenderse y luego cada `everyTicks` (lleva la cuenta en `counter`). */
export function pulseSpeaker(world: World, ctx: TickCtx, s: TrapScratch, n: number, rising: boolean): void {
  const t = world.traps;
  const kind = t.kind[n] ?? 0;
  if (rising) t.counter[n] = 0;
  const beat = t.counter[n] ?? 0;
  if (beat === 0) {
    const x = (t.x[n] ?? 0) + 0.5;
    const y = (t.y[n] ?? 0) + 0.5;
    emitSound(world.fields, ctx.content.fields.sound, x, y, s.loudness[kind] ?? 0, t.cause[n] ?? 0);
  }
  t.counter[n] = beat + 1 >= (s.everyTicks[kind] ?? 1) ? 0 : beat + 1;
}

/** Un tick activo del aspersor de la fila `n`: encala su radio (mata nodos y renueva la cal mientras rocía). */
export function spray(world: World, ctx: TickCtx, s: TrapScratch, n: number): void {
  const t = world.traps;
  const tile = (t.y[n] ?? 0) * ctx.content.terrain.width + (t.x[n] ?? 0);
  limeArea(world, ctx, tile, s.radius[t.kind[n] ?? 0] ?? 0, t.cause[n] ?? 0);
}

/** El foco de la fila `n` se enciende (`on` = 1) o se apaga: su luz lleva la causa de su `trap.fired`. */
export function light(world: World, s: TrapScratch, n: number, on: number): void {
  const t = world.traps;
  const f = world.fields;
  const cause = t.cause[n] ?? 0;
  if (on === 0) {
    removeLight(f, lightOf(f, cause));
    return;
  }
  const kind = t.kind[n] ?? 0;
  addLight(f, (t.x[n] ?? 0) + 0.5, (t.y[n] ?? 0) + 0.5, s.level[kind] ?? 0, s.lightRadius[kind] ?? 0, cause);
}

/** ¿Hay algún foso abierto? Si no, `fallIntoPits` no recorre a los zombies. O(componentes). */
export function anyOpenPit(t: Traps, s: TrapScratch): boolean {
  for (let n = 0; n < t.count; n++) {
    if (s.behavior[t.kind[n] ?? 0] === BEHAVIOR.pit && t.out[n] === 1) return true;
  }
  return false;
}

/** El zombie que está sobre un foso abierto y no lleno cae y muere (daño de caída); suena el golpe. O(zombies). */
export function fallIntoPits(world: World, ctx: TickCtx, s: TrapScratch): void {
  const t = world.traps;
  const z = world.zombies.agents;
  const { width, height } = ctx.content.terrain;
  for (let i = z.count - 1; i >= 0; i--) {
    const tx = Math.floor(z.x[i] ?? 0);
    const ty = Math.floor(z.y[i] ?? 0);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
    const tile = ty * width + tx;
    const n = (s.tileNode[tile] ?? 0) - 1;
    if (n < 0 || t.out[n] !== 1) continue;
    const kind = t.kind[n] ?? 0;
    if (s.behavior[kind] !== BEHAVIOR.pit || pitFull(world, ctx.content, n, tile)) continue; // lleno: se cruza
    const outcome = hitOutcome(z.state[i] ?? 0, DAMAGE.fall);
    const id = ctx.emit({ type: TRAP_HIT, actors: [kind, z.kind[i] ?? 0, tile, outcome], cause: t.cause[n] ?? 0 });
    applyHit(world, ctx, i, outcome, id);
    emitSound(world.fields, ctx.content.fields.sound, tx + 0.5, ty + 0.5, s.noise[kind] ?? 0, id);
  }
}
