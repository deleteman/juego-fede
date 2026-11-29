// Jugador scripteado "farmer": trabaja una parcela fija junto al buhonero, vende la mochila y duerme junto a la puerta de casa.
// Lee el mundo como el jugador lee la pantalla; solo actúa con comandos y rodea lo sólido (route.ts). Si lo agarran, forcejea; nunca pelea. Sin azar: los últimos `restDays` de cada `restEvery` días no sale.
// Sin estado propio: cada comando sale de (tick, mundo), así que sigue igual tras guardar y cargar.
import type { Command, SimContent, World } from '../../packages/sim/src/index';
import { cropsInSeason, isNightAt } from '../../packages/sim/src/index';
import { router } from './route';
import type { Script } from './scripted-player';

/** Parcela de 4×3 junto al buhonero (6, 4), toda de tierra labrable en el mapa de la granja. */
const PLOT = { x: 12, y: 10, w: 4, h: 3 } as const;
const VENDOR = 'peddler';
/** Solar junto a cuya puerta duerme (ADR 0004). */
const HOME = 'house';
/** Distancia a la que se da por llegado (menor que el alcance de content, para actuar seguro). */
const ARRIVE = 0.5;
/** `grabbedBy` cuando nadie lo agarra (NO_AGENT de la sim). */
const NO_GRAB = -1;
const STRUGGLE: Command = { type: 'struggle' };
const TILLED_YES = 1;

type Target = { x: number; y: number };

export type FarmerOptions = {
  /** Cada cuántos días se queda en casa (0 = nunca): provoca sequía y cosechas pasadas. */
  restEvery: number;
  /** Días seguidos que se queda en casa al final de cada ciclo (≥ 2 para que una sequía llegue a matar). */
  restDays: number;
};

/** Unidades de un almacén por objeto; `tile` solo cuenta en el suelo. */
function stacksIn(world: Readonly<World>, storeId: string, tile: number): Map<string, number> {
  const s = world.storage;
  const slot = s.storeIds.indexOf(storeId) + 1;
  const out = new Map<string, number>();
  if (slot === 0) return out;
  for (let i = 0; i < s.count; i++) {
    if (s.store[i] !== slot || s.tile[i] !== tile) continue;
    const id = s.itemIds[(s.item[i] ?? 0) - 1] ?? '';
    out.set(id, (out.get(id) ?? 0) + (s.qty[i] ?? 0));
  }
  return out;
}

/** Lo que pide el tile `i` de la parcela ahora mismo, o null si nada. */
function tileTask(world: Readonly<World>, content: SimContent, i: number, groundId: string): Command | null {
  const f = world.farm;
  const x = i % f.width;
  const y = Math.floor(i / f.width);
  if (stacksIn(world, groundId, i).size > 0) return { type: 'pickup', x, y, tool: 'hands' };
  const slot = f.crop[i] ?? 0;
  if (slot !== 0) {
    if ((f.growth[i] ?? 0) >= 1) return { type: 'harvest', x, y, tool: 'hands' };
    const crop = content.crops[f.cropIds[slot - 1] ?? ''];
    const low = crop === undefined ? 0 : content.farm.waterBands[crop.water][0];
    // Riega con margen: una ronda más tarde todavía estará dentro de la banda.
    return (f.moisture[i] ?? 0) < low + content.farm.waterAmount / 2 ? { type: 'water', x, y, tool: 'hands' } : null;
  }
  if (f.tilled[i] !== TILLED_YES) return { type: 'till', x, y, tool: 'shovel' };
  const crops = cropsInSeason(content, world.tick);
  if (crops.length === 0) return null; // invierno: nada que sembrar
  return { type: 'plant', x, y, crop: crops[(x + y) % crops.length] ?? crops[0] ?? '', tool: 'hands' };
}

/** Intención de joystick hacia `t`, sin pasarse: cerca del destino frena en proporción. */
function walkTo(world: Readonly<World>, t: Target, speed: number): Command {
  const dx = t.x - world.player.x;
  const dy = t.y - world.player.y;
  const d = Math.hypot(dx, dy);
  const k = Math.min(1, d / speed) / d;
  return { type: 'setMoveIntent', dx: dx * k, dy: dy * k };
}

export function farmer(content: SimContent, options: FarmerOptions): Script {
  const { ticksPerDay } = content.config;
  const speed = content.config.playerSpeed;
  const stores = Object.values(content.stores);
  const carriedStore = stores.find((s) => s.role === 'carried');
  const groundId = stores.find((s) => s.role === 'ground')?.id ?? '';
  const vendor = content.vendors[VENDOR];
  const home = content.sites[HOME];
  if (carriedStore === undefined || vendor === undefined || home === undefined)
    throw new Error('farmer: falta mochila, buhonero o casa');
  const bedAt: Target = { x: home.bed[0], y: home.bed[1] };
  const carriedId = carriedStore.id;
  const vendorAt: Target = { x: vendor.position[0], y: vendor.position[1] };
  const route = router(content);
  const maxYield = Math.max(...Object.values(content.crops).map((c) => c.yield));

  const tiles: number[] = [];
  const width = content.terrain.width;
  for (let y = PLOT.y; y < PLOT.y + PLOT.h; y++)
    for (let x = PLOT.x; x < PLOT.x + PLOT.w; x++) tiles.push(y * width + x);
  const stopped = (world: Readonly<World>): boolean => world.player.intentX === 0 && world.player.intentY === 0;
  const stop = (world: Readonly<World>): Command | null =>
    stopped(world) ? null : { type: 'setMoveIntent', dx: 0, dy: 0 };
  /** Camina hacia `t` rodeando lo sólido (route.ts); llegado, frena. */
  const go = (world: Readonly<World>, t: Target): Command | null => {
    if (Math.hypot(t.x - world.player.x, t.y - world.player.y) <= ARRIVE) return stop(world);
    const [x, y] = route(world, t.x, t.y);
    return walkTo(world, { x, y }, speed);
  };
  /** Ya parado junto al objetivo (si no, el comando es caminar o frenar). */
  const at = (world: Readonly<World>, t: Target): boolean =>
    stopped(world) && Math.hypot(t.x - world.player.x, t.y - world.player.y) <= ARRIVE;

  const sell = (world: Readonly<World>, pack: Map<string, number>): Command | null => {
    if (!at(world, vendorAt)) return go(world, vendorAt);
    for (const [item, qty] of pack) return { type: 'sell', vendor: VENDOR, item, qty };
    return null;
  };

  return (t, world) => {
    if (world.player.sleeping === 1) return null;
    if (world.player.grabbedBy !== NO_GRAB) return STRUGGLE; // agarrado: toques rápidos hasta soltarse
    if (isNightAt(t, content.config)) return at(world, bedAt) ? { type: 'sleep' } : go(world, bedAt);
    const day = Math.floor(t / ticksPerDay);
    if (options.restEvery > 0 && day % options.restEvery >= options.restEvery - options.restDays) return stop(world);

    const pack = stacksIn(world, carriedId, -1);
    // Ranuras libres de la mochila (cada objeto ocupa una por cada stackSize unidades), en unidades.
    let used = 0;
    for (const q of pack.values()) used += Math.ceil(q / carriedStore.stackSize);
    const room = (carriedStore.slots - used) * carriedStore.stackSize;
    if (room < maxYield) return sell(world, pack); // no cabe otra cosecha: vaciar antes de seguir

    for (const i of tiles) {
      const task = tileTask(world, content, i, groundId);
      if (task === null || task.type === 'noop' || !('x' in task)) continue;
      const target = { x: task.x, y: task.y };
      if (!at(world, target)) return go(world, target);
      return task;
    }
    return pack.size > 0 ? sell(world, pack) : stop(world);
  };
}
