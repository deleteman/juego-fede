// Estado mutable de la simulación. Todo lo que hay aquí se serializa (ADR 0002).
import type { Command } from '../core/commands';
import type { Content } from '@barbecho/content';
import type { RngStates } from '../core/rng';
import { NO_AGENT } from './agents';
import { createFarm, type Farm } from './farm';
import { createFields, type Fields } from './fields';
import { createFire, type Fire } from './fire';
import { createSites, type Sites } from './sites';
import { createTrees, type Trees } from './trees';
import { createTraps, type Traps } from './traps';
import { createCorpses, type Corpses } from './corpses';
import { createMycelium, type Mycelium } from './mycelium';
import { createProcessing, type Processing } from './processing';
import { createProjectiles, type Projectiles } from './projectiles';
import { createStorage, type Storage } from './storage';
import { createZombies, type Zombies } from './zombies';

export type Player = {
  /** Posición en tiles. */
  x: number;
  y: number;
  /** Intención de movimiento saneada: finita y de longitud ≤ 1. */
  intentX: number;
  intentY: number;
  /** Monedas (placeholder de la economía: el vendedor paga precio constante). */
  coins: number;
  /** 1 = refugiado y durmiendo hasta el amanecer: no se mueve y el host avanza a ráfagas. */
  sleeping: number;
  /** Resistencia: cada golpe la gasta y se recupera sola (combat.ts). */
  stamina: number;
  /** Tick desde el que puede volver a usar un arma (cooldown del último golpe). */
  readyTick: number;
  /** Impulso del esquive en curso, en tiles por tick (combat-dodge.ts); lo aplica movement.ts. */
  dodgeX: number;
  dodgeY: number;
  /** Tick en que acaba el último esquive (0 = nunca ha esquivado). */
  dodgeUntil: number;
  /** Tick hasta el que nada puede agarrar al jugador (esquive, soltarse o tras un mordisco). */
  invulnUntil: number;
  /** Id estable del zombie que lo agarra (NO_AGENT = libre); agarrado no anda ni golpea (grab.ts). */
  grabbedBy: number;
  /** Toques rápidos dados en el agarrón en curso. */
  grabTaps: number;
  /** Tick en que muerde el zombie si el jugador no se ha soltado. */
  grabUntil: number;
  /** Id del evento del agarrón en curso: causa del mordisco o de soltarse. NO_EVENT si no hay. */
  grabEvent: number;
  /** Exposición de 0 a 1: esporas, agarrones y mordiscos la suben; dormir la baja (exposure.ts). */
  exposure: number;
  /** 1 = pierna herida por un mordisco: cojea hasta curarse durmiendo. */
  wound: number;
  /** Noches dormidas desde la herida. */
  healNights: number;
};

/** Sin evento (p. ej. antes del primer `season.start`); cabe en u32 para el guardado. */
export const NO_EVENT = 0xffffffff;

export type Weather = {
  /** Precipitación: 0 = nada, 1 = lluvia (2 = nieve queda reservado, fuera de la slice). */
  precip: number;
  /** Rumbo del viento, índice en WIND_DIRS (0 = norte, sentido horario). */
  windDir: number;
  /** Id del `season.start` en curso: causa de los cambios de clima. NO_EVENT si aún no hubo. */
  seasonEvent: number;
  /** Id del `rain.start` de la lluvia en curso o de la última: causa de lo que moja. NO_EVENT si aún no llovió. */
  rainEvent: number;
};

export type World = {
  readonly seed: number;
  tick: number;
  nextEventId: number;
  readonly player: Player;
  readonly weather: Weather;
  readonly farm: Farm;
  readonly storage: Storage;
  readonly processing: Processing;
  /** Olor, esporas, sonido y luz. */
  readonly fields: Fields;
  /** Zombies de la región activa. */
  readonly zombies: Zombies;
  /** Esporulación por casilla y nodos. */
  readonly mycelium: Mycelium;
  /** Casillas ardiendo y ceniza. */
  readonly fire: Fire;
  /** Golpes de hacha y lo que despejan los árboles talados (copias vivas de blocked y shade). */
  readonly trees: Trees;
  /** Etapa de cada solar (casa): ruina, obra o en pie (ADR 0004). */
  readonly sites: Sites;
  /** Piedras y petardos en vuelo (projectiles.ts). */
  readonly projectiles: Projectiles;
  /** Grafo de componentes: trampas y automatización (ADR 0005). */
  readonly traps: Traps;
  /** Pila de cadáveres por casilla (3.2b). */
  readonly corpses: Corpses;
  readonly rng: RngStates;
  /** Comandos pendientes; se vacía al inicio de cada tick. */
  readonly commands: Command[];
};

export function createPlayer(): Player {
  return {
    x: 0,
    y: 0,
    intentX: 0,
    intentY: 0,
    coins: 0,
    sleeping: 0,
    stamina: 0,
    readyTick: 0,
    dodgeX: 0,
    dodgeY: 0,
    dodgeUntil: 0,
    invulnUntil: 0,
    grabbedBy: NO_AGENT,
    grabTaps: 0,
    grabUntil: 0,
    grabEvent: NO_EVENT,
    exposure: 0,
    wound: 0,
    healNights: 0,
  };
}

export function createWeather(): Weather {
  return { precip: 0, windDir: 0, seasonEvent: NO_EVENT, rainEvent: NO_EVENT };
}

/** El contenido fija el tamaño y la humedad inicial de la granja (terreno del mapa). */
export function createWorld(
  seed: number,
  content: Pick<
    Content,
    | 'terrain'
    | 'soils'
    | 'soilOrder'
    | 'storage'
    | 'fields'
    | 'zombies'
    | 'mycelium'
    | 'fire'
    | 'combat'
    | 'farm'
    | 'siteOrder'
    | 'traps'
  >,
): World {
  const player = createPlayer();
  player.stamina = content.combat.stamina.max; // empieza descansado
  return {
    seed: seed >>> 0,
    tick: 0,
    nextEventId: 0,
    player,
    weather: createWeather(),
    farm: createFarm(content),
    storage: createStorage(content),
    processing: createProcessing(),
    fields: createFields(content),
    zombies: createZombies(content),
    mycelium: createMycelium(content),
    fire: createFire(content),
    trees: createTrees(content),
    sites: createSites(content),
    projectiles: createProjectiles(content),
    traps: createTraps(content),
    corpses: createCorpses(content),
    rng: new Map(),
    commands: [],
  };
}

/** Encola un comando; la sim lo aplica al inicio del siguiente tick. */
export function applyCommand(world: World, command: Command): void {
  world.commands.push(command);
}
