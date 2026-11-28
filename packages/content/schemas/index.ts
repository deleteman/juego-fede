// Registro de tipos de contenido: dónde viven sus JSON y con qué esquema se validan.
import type { Config } from './config.ts';
import type { Crop } from './crop.ts';
import type { FarmConfig } from './farm.ts';
import type { Soil } from './soil.ts';
import type { Item } from './item.ts';
import type { Store } from './store.ts';
import type { Station } from './station.ts';
import type { Recipe } from './recipe.ts';
import type { Vendor } from './vendor.ts';
import type { Structure } from './structure.ts';
import type { Site } from './site.ts';
import type { RenderConfig } from './render.ts';
import type { StorageConfig } from './storage.ts';
import type { FieldsConfig } from './fields.ts';
import type { ZombiesConfig } from './zombies.ts';
import type { MyceliumConfig } from './mycelium.ts';
import type { FireConfig } from './fire.ts';
import type { CombatConfig } from './combat.ts';
import type { BodyConfig } from './body.ts';
import type { Weapon } from './weapon.ts';
import type { I18n } from './i18n.ts';
import type { SEASONS } from './common.ts';
import type { TextTable } from './text.ts';
import type { Component, TrapsConfig } from './component.ts';
import type { CorpsesConfig } from './corpses.ts';
import type { WeatherSeason } from './weather.ts';

export { cropSchema, type Crop } from './crop.ts';
export { farmSchema, FARM_VERBS, HANDS, type FarmConfig, type FarmVerb } from './farm.ts';
export { mapSchema, isTileLayer, type TiledMap, type TiledTileLayer } from './map.ts';
export { soilSchema, type Soil } from './soil.ts';
export { itemSchema, ITEM_KINDS, type Item } from './item.ts';
export { storeSchema, type Store } from './store.ts';
export { stationSchema, type Station } from './station.ts';
export { recipeSchema, type Recipe } from './recipe.ts';
export { vendorSchema, type Vendor } from './vendor.ts';
export { siteSchema, siteStageSchema, type Site, type SiteStage } from './site.ts';
export { structureSchema, STRUCTURE_KINDS, NO_TILE, type Structure } from './structure.ts';
export { renderSchema, type RenderConfig } from './render.ts';
export { storageSchema, type StorageConfig } from './storage.ts';
export { fieldsSchema, type FieldsConfig } from './fields.ts';
export { zombiesSchema, type ZombiesConfig } from './zombies.ts';
export { myceliumSchema, type MyceliumConfig } from './mycelium.ts';
export { fireSchema, type FireConfig } from './fire.ts';
export { combatSchema, type CombatConfig } from './combat.ts';
export { bodySchema, type BodyConfig } from './body.ts';
export { weaponSchema, WEAPON_DELIVERIES, DAMAGE_KINDS, type Weapon } from './weapon.ts';
export {
  componentSchema,
  trapsSchema,
  COMPONENT_BEHAVIORS,
  COMPONENT_INPUTS,
  POWER_PORT,
  type Component,
  type ComponentBehavior,
  type TrapsConfig,
} from './component.ts';
export { corpsesSchema, type CorpsesConfig } from './corpses.ts';
export { configSchema, type Config } from './config.ts';
export { i18nSchema, type I18n } from './i18n.ts';
export { textSchema, type TextTable } from './text.ts';
export { weatherSchema, WIND_DIRS, type WeatherSeason } from './weather.ts';
export { SEASONS } from './common.ts';
export type Season = (typeof SEASONS)[number];

/** Rejilla de terreno compilada del mapa (row-major, índice = y · width + x). */
export type Terrain = {
  readonly width: number;
  readonly height: number;
  /** Índice en `soilOrder`. */
  readonly soil: readonly number[];
  /** Sombra de árboles en [0, 1]. */
  readonly shade: readonly number[];
  /** 1 = base de una estructura (tronco, muro): no se labra ni se pisa (cuando haya colisiones). */
  readonly blocked: readonly number[];
  /** 1 = tapado por la parte alta de una estructura (copa, tejado): se pisa por detrás, no se labra. */
  readonly covered: readonly number[];
  /** 1 = hondonada (capa `hollow` del mapa): recoge la escorrentía de alrededor y se encharca antes. */
  readonly hollow: readonly number[];
  /** 0 = sin árbol; k = base de un árbol de la estructura `treeOrder[k − 1]` (se tala con el hacha). */
  readonly tree: readonly number[];
};

/** Forma del bundle compilado; es el `Content` que reciben sim y game. */
export type Bundle = {
  readonly config: Config;
  readonly i18n: I18n;
  readonly crops: Readonly<Record<string, Crop>>;
  /** Ids de cultivo ordenados: el índice + 1 es lo que guarda la rejilla de la granja (0 = vacío). */
  readonly cropOrder: readonly string[];
  readonly soils: Readonly<Record<string, Soil>>;
  /** Ids de suelo ordenados: el índice es lo que guarda `terrain.soil`. */
  readonly soilOrder: readonly string[];
  readonly farm: FarmConfig;
  readonly items: Readonly<Record<string, Item>>;
  /** Almacenes; hay exactamente uno `carried` (mochila) y uno `ground` (suelo). */
  readonly stores: Readonly<Record<string, Store>>;
  readonly storage: StorageConfig;
  /** Campos de estímulo: olor, esporas, sonido y luz. */
  readonly fields: FieldsConfig;
  /** Zombies: población inicial y parámetros por tipo. */
  readonly zombies: ZombiesConfig;
  /** Micelio: esporulación por casilla y nodos. */
  readonly mycelium: MyceliumConfig;
  /** Fuego: encendido, propagación por combustible y viento. */
  readonly fire: FireConfig;
  /** Combate: kit, resistencia y tiempos de aturdimiento y derribo. */
  readonly combat: CombatConfig;
  /** Cuerpo del jugador: exposición y heridas. */
  readonly body: BodyConfig;
  readonly weapons: Readonly<Record<string, Weapon>>;
  /** Ids de arma ordenados: el índice es lo que llevan los eventos de combate. */
  readonly weaponOrder: readonly string[];
  readonly stations: Readonly<Record<string, Station>>;
  readonly recipes: Readonly<Record<string, Recipe>>;
  readonly vendors: Readonly<Record<string, Vendor>>;
  /** Estructuras de varios tiles que el mapa estampa (árboles, casas). */
  readonly structures: Readonly<Record<string, Structure>>;
  /** Ids de las estructuras kind tree ordenados: índice + 1 es lo que guarda `terrain.tree`. */
  readonly treeOrder: readonly string[];
  /** Solares de estructuras que se levantan en partida (casa); ver ADR 0004. */
  readonly sites: Readonly<Record<string, Site>>;
  /** Ids de solar ordenados: el índice es lo que guardan el estado y los eventos. */
  readonly siteOrder: readonly string[];
  /** Componentes de trampa y automatización (ADR 0005). */
  readonly components: Readonly<Record<string, Component>>;
  /** Ids de componente ordenados: el índice es lo que guardan el estado y los eventos. */
  readonly componentOrder: readonly string[];
  /** Límites del grafo de componentes. */
  readonly traps: TrapsConfig;
  /** Cadáveres: pila por casilla, bloqueo y materia orgánica. */
  readonly corpses: CorpsesConfig;
  readonly render: RenderConfig;
  readonly terrain: Terrain;
  /** Clima por estación; están las cuatro. */
  readonly weather: Readonly<Record<Season, WeatherSeason>>;
  /** Textos por idioma; todos tienen las mismas claves que `i18n.defaultLocale`. */
  readonly text: Readonly<Record<string, TextTable>>;
};
