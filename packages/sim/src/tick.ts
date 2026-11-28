// Un paso de simulación: comandos, después sistemas en orden fijo, después avanza el reloj.
import { applyQueued } from './core/apply-command';
import { createEmitter, type Emit, type SimEvent } from './core/events';
import { createRng, type Rng } from './core/rng';
import { updateCombat } from './systems/combat';
import { updateMovement } from './systems/movement';
import { updateProjectiles } from './systems/projectiles';
import { updateProcessing } from './systems/processing';
import { updateRest } from './systems/rest';
import { updateFarm } from './systems/farm';
import { updateFields } from './systems/fields';
import { updateFire } from './systems/fire';
import { updateZombieBurn } from './systems/zombie-burn';
import { updateGriton } from './systems/griton';
import { updateHearth } from './systems/hearth';
import { updateHorde } from './systems/horde';
import { updateMycelium } from './systems/mycelium';
import { updateStorage } from './systems/storage';
import { updateWeather } from './systems/weather';
import { updateZombies } from './systems/zombies';
import { updateGrab } from './systems/grab';
import { updateExposure } from './systems/exposure';
import { updateTraps } from './systems/traps';
import type { Content } from '@barbecho/content';
import { ensureFarm } from './world/farm';
import { ensureFields } from './world/fields';
import { ensureFire } from './world/fire';
import { ensureProjectiles } from './world/projectiles';
import { ensureSites } from './world/sites';
import { ensureTrees } from './world/trees';
import { ensureTraps } from './world/traps';
import { ensureCorpses } from './systems/corpses';
import { ensureMycelium } from './world/mycelium';
import { ensureStorage } from './world/storage';
import { ensureZombies } from './world/zombies';
import type { World } from './world/world';

/** Bundle congelado de @barbecho/content; la sim solo lo lee por ctx.content. */
export type SimContent = Content;

export type TickCtx = {
  readonly world: World;
  readonly rng: Rng;
  readonly emit: Emit;
  readonly content: SimContent;
  readonly log: (msg: string) => void;
  /** Eventos emitidos en el último tick; se vacía al empezar cada tick. */
  readonly events: SimEvent[];
};

export type System = (world: World, ctx: TickCtx) => void;

/** Orden fijo de sistemas. Cambiarlo cambia los goldens: explicar el porqué en el commit. */
export const SYSTEMS: readonly System[] = [
  updateMovement, // primero: el resto lee la posición ya actualizada
  updateCombat, // tras movement: el que se levanta va a donde está el jugador ya movido; antes de zombies, que lo mueven
  updateProjectiles, // tras combat: lo que cae aturde sin que el levantarse de este tick lo deshaga; antes de fields, que propaga su ruido
  updateWeather, // antes que farm/fields/zombies (cuando lleguen): leen la lluvia y el viento de este tick
  updateRest, // tras weather: despierta en el tick del amanecer, el mismo en que se emite day.dawn
  updateFarm, // tras weather: la lluvia de esta hora moja antes de evaluar el crecimiento
  updateStorage, // tras farm: una pila en el suelo lee la humedad del tile ya actualizada
  updateProcessing, // tras storage: lo recién hecho no envejece en el tick en que sale
  updateFire, // tras weather (lluvia y viento de este tick) y farm; antes de mycelium y fields: las esporas quemadas y la luz cuentan ya
  updateZombieBurn, // tras fire: se prende quien pisa una casilla que ya arde; antes de fields: su luz cuenta este tick
  updateMycelium, // tras farm (humedad y restos de esta hora) y antes de fields: lo que sueltan los nodos viaja este tick
  updateHearth, // tras movement (dentro o fuera) y rest; antes de fields: la luz de la ventana y el humo cuentan ya
  updateTraps, // tras movement (pisa quien ya se movió); antes de fields: lo que emitan los actuadores (3.2) cuenta ya
  updateFields, // tras weather (lluvia y viento de este tick) y movement (el olor cae donde está el jugador)
  updateZombies, // tras fields: oye los pulsos ya avanzados y ve con la luz de este tick
  updateGrab, // tras zombies: agarra quien ya ha llegado al contacto; muerde quien agotó su tiempo
  updateExposure, // tras grab y fields: suma las esporas de este tick después del agarrón
  updateGriton, // tras zombies: grita quien acaba de pasar a perseguir; el pulso se oye en el tick siguiente
  updateHorde, // último: cuenta los grupos ya movidos, incluido el Gritón que acaba de gritar
];

export type CtxOptions = { log?: (msg: string) => void };

const noLog = (): void => {};

/** Contexto ligado a un World; se crea una vez (y otra vez tras cargar), no por tick. */
export function createCtx(world: World, content: SimContent, options: CtxOptions = {}): TickCtx {
  const events: SimEvent[] = [];
  ensureFarm(world.farm, content); // guardados anteriores a la granja
  ensureStorage(world.storage, content); // y al almacenamiento
  ensureFields(world.fields, content); // y a los campos (v < 8)
  ensureZombies(world.zombies, content); // y a los zombies (v < 9)
  ensureMycelium(world.mycelium, content); // y al micelio (v < 11)
  ensureFire(world.fire, content); // y al fuego (v < 12)
  ensureProjectiles(world.projectiles, content); // y a los proyectiles (v < 17)
  ensureTrees(world.trees, content); // rehace lo talado desde content (y v < 19: sin golpes)
  ensureSites(world.sites, world.trees, content); // y los muros alzados (v < 21: todo en ruina)
  ensureTraps(world.traps, content); // y el grafo de componentes (v < 23: sin componentes)
  ensureCorpses(world, content); // y las pilas que chocan (v < 24: sin cadáveres); tras trees y traps
  return {
    world,
    rng: createRng(world.seed, world.rng),
    emit: createEmitter(world, events),
    content,
    log: options.log ?? noLog,
    events,
  };
}

/** `systems` solo se pasa en tests; el juego usa siempre SYSTEMS. */
export function tick(world: World, ctx: TickCtx, systems: readonly System[] = SYSTEMS): void {
  if (ctx.world !== world) throw new Error('TickCtx creado para otro World');
  ctx.events.length = 0;
  for (let i = 0; i < world.commands.length; i++) {
    const command = world.commands[i];
    if (command !== undefined) applyQueued(world, command, ctx);
  }
  world.commands.length = 0;
  for (let i = 0; i < systems.length; i++) systems[i]?.(world, ctx);
  world.tick++;
}
