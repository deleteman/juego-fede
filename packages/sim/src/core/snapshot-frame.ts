// Frame que el render lee del snapshot (snapshot.ts): arrays reservados una vez y rellenados in place.
import { copyAgentView, createAgentView, type AgentView } from './snapshot-agents';
import { copyFieldView, createFieldView, type FieldView } from './snapshot-fields';
import { copyLightView, createLightView, type LightView } from './snapshot-lights';
import { copySiteView, createSiteView, type SiteView } from './snapshot-sites';
import { copySoundView, createSoundView, type SoundView } from './snapshot-sounds';
import { copyTrapView, createTrapView, type TrapView } from './snapshot-traps';
import { copyProjectileView, createProjectileView, type ProjectileView } from './snapshot-projectiles';

export const MAX_BACKPACK = 32;
export const MAX_JOB_VIEWS = 8;
/** Entradas (almacén, objeto) de los almacenes fijos: silo y bodega, agregadas por objeto. */
export const MAX_STORED = 32;

/** Frame plano que el lector rellena in place; se reutiliza, nunca se crea por tick. */
export type SnapshotFrame = {
  tick: number;
  playerX: number;
  playerY: number;
  coins: number;
  flags: number;
  windDir: number;
  /** PLAYER_FLAG. */
  playerFlags: number;
  /** Resistencia, 0–255 sobre combat.stamina.max. */
  stamina: number;
  /** Exposición, 0–255. */
  exposure: number;
  /** Toques dados en el agarrón en curso. */
  grabTaps: number;
  readonly width: number;
  readonly height: number;
  readonly farmCrop: Uint8Array;
  readonly farmFlags: Uint8Array;
  /** GROUND_FLAG por tile. */
  readonly ground: Uint8Array;
  /** Humedad del suelo por tile, 0–255. */
  readonly moisture: Uint8Array;
  /** Charco por tile: 0 = no hay; si no, profundidad relativa a farm.puddle.maxDepth, 1–255. */
  readonly puddle: Uint8Array;
  /** Cadáveres por tile (0–255): game dibuja la pila; desde corpses.blockAt choca. */
  readonly corpses: Uint8Array;
  backpackCount: number;
  readonly bpItem: Uint8Array;
  readonly bpFresh: Uint8Array;
  readonly bpQty: Uint16Array;
  jobCount: number;
  readonly jobStation: Uint8Array;
  readonly jobRecipe: Uint8Array;
  readonly jobHours: Uint16Array;
  storedCount: number;
  /** Índice + 1 en storeOrder (ids de content.stores ordenados). */
  readonly stStore: Uint8Array;
  readonly stItem: Uint8Array;
  readonly stFresh: Uint8Array;
  readonly stQty: Uint16Array;
  /** Zombies de la región activa. */
  readonly agents: AgentView;
  /** Piedras y petardos en vuelo. */
  readonly projectiles: ProjectileView;
  /** Fuentes de luz de la sim (fuego), en tiles. */
  readonly lights: LightView;
  /** Rejillas de olor, esporas y luz de la sim, para el overlay de debug. */
  readonly fields: FieldView;
  /** Etapa y avance de cada solar (siteOrder). */
  readonly sites: SiteView;
  /** Pulsos de sonido recién emitidos con su alcance por rumbo, para dibujar la onda. */
  readonly sounds: SoundView;
  /** Componentes de trampa colocados, su señal y sus cables (v18). */
  readonly traps: TrapView;
};

export function createFrame(width: number, height: number): SnapshotFrame {
  return {
    tick: 0,
    playerX: 0,
    playerY: 0,
    coins: 0,
    flags: 0,
    windDir: 0,
    playerFlags: 0,
    stamina: 0,
    exposure: 0,
    grabTaps: 0,
    width,
    height,
    farmCrop: new Uint8Array(width * height),
    farmFlags: new Uint8Array(width * height),
    ground: new Uint8Array(width * height),
    moisture: new Uint8Array(width * height),
    puddle: new Uint8Array(width * height),
    corpses: new Uint8Array(width * height),
    backpackCount: 0,
    bpItem: new Uint8Array(MAX_BACKPACK),
    bpFresh: new Uint8Array(MAX_BACKPACK),
    bpQty: new Uint16Array(MAX_BACKPACK),
    jobCount: 0,
    jobStation: new Uint8Array(MAX_JOB_VIEWS),
    jobRecipe: new Uint8Array(MAX_JOB_VIEWS),
    jobHours: new Uint16Array(MAX_JOB_VIEWS),
    storedCount: 0,
    stStore: new Uint8Array(MAX_STORED),
    stItem: new Uint8Array(MAX_STORED),
    stFresh: new Uint8Array(MAX_STORED),
    stQty: new Uint16Array(MAX_STORED),
    agents: createAgentView(),
    projectiles: createProjectileView(),
    lights: createLightView(),
    fields: createFieldView(),
    sites: createSiteView(),
    sounds: createSoundView(),
    traps: createTrapView(),
  };
}

export function copyFrame(from: SnapshotFrame, to: SnapshotFrame): void {
  to.tick = from.tick;
  to.playerX = from.playerX;
  to.playerY = from.playerY;
  to.coins = from.coins;
  to.flags = from.flags;
  to.windDir = from.windDir;
  to.playerFlags = from.playerFlags;
  to.stamina = from.stamina;
  to.exposure = from.exposure;
  to.grabTaps = from.grabTaps;
  to.farmCrop.set(from.farmCrop);
  to.farmFlags.set(from.farmFlags);
  to.ground.set(from.ground);
  to.moisture.set(from.moisture);
  to.puddle.set(from.puddle);
  to.corpses.set(from.corpses);
  to.backpackCount = from.backpackCount;
  to.bpItem.set(from.bpItem);
  to.bpFresh.set(from.bpFresh);
  to.bpQty.set(from.bpQty);
  to.jobCount = from.jobCount;
  to.jobStation.set(from.jobStation);
  to.jobRecipe.set(from.jobRecipe);
  to.jobHours.set(from.jobHours);
  to.storedCount = from.storedCount;
  to.stStore.set(from.stStore);
  to.stItem.set(from.stItem);
  to.stFresh.set(from.stFresh);
  to.stQty.set(from.stQty);
  copyAgentView(from.agents, to.agents);
  copyProjectileView(from.projectiles, to.projectiles);
  copyLightView(from.lights, to.lights);
  copyFieldView(from.fields, to.fields);
  copySiteView(from.sites, to.sites);
  copySoundView(from.sounds, to.sounds);
  copyTrapView(from.traps, to.traps);
}
