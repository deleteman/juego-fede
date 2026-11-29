// API pública de la simulación: `game` y `tools` no importan nada más.
export { createWorld, applyCommand, NO_EVENT, type World, type Weather } from './world/world';
export { tick, createCtx, SYSTEMS, type TickCtx, type System, type SimContent } from './tick';
export { serialize, deserialize, SCHEMA_VERSION, type DeserializeResult } from './core/serialize';
export { hashWorld } from './core/hash';
export { REACH_UNIT, SOUND_RAYS } from './world/fields';
export { MAX_SOUND_VIEWS, type SoundView } from './core/snapshot-sounds';
export { MAX_TRAP_VIEWS, MAX_WIRE_VIEWS, TRAP_FLAG, WIRE_FLAG, type TrapView } from './core/snapshot-traps';
export {
  writeSnapshot,
  readSnapshot,
  createFrame,
  copyFrame,
  snapshotBytes,
  SNAPSHOT_VERSION,
  FARM_FLAG,
  GROUND_FLAG,
  NODE_CROP,
  SNAP_FLAG,
  PLAYER_FLAG,
  MAX_BACKPACK,
  MAX_JOB_VIEWS,
  MAX_STORED,
  type SnapshotFrame,
} from './core/snapshot';
export {
  canShelter,
  contextAction,
  createContextAction,
  cropsInSeason,
  placesOf,
  sellPrice,
  CONTEXT,
  CHOICE,
  type ContextAction,
  type ContextKind,
  type Place,
  type PlaceKind,
} from './core/context-action';
export { siteNeed, type SiteNeed } from './core/site-need';
export { aimTarget, createAimLock, type AimLock } from './core/aim-target';
export { gameTime, createGameTime, type GameTime } from './core/time';
export { calendarAt, createCalendar, isNightAt, tickOfHour, ticksPerHour, type Calendar } from './core/calendar';
export { WEATHER_EVENTS } from './systems/weather';
export { FARM_EVENTS, WITHER } from './systems/farm';
export { REJECT } from './systems/farm-commands';
export { STORAGE_EVENTS, grantCarried } from './systems/storage-ops';
export { STORAGE_REJECT } from './systems/storage-commands';
export type { Storage } from './world/storage';
export { PROCESS_EVENTS } from './systems/processing';
export { PROCESS_REJECT } from './systems/processing-commands';
export type { Processing } from './world/processing';
export { COMMERCE_EVENTS, COMMERCE_REJECT } from './systems/commerce';
export { REST_EVENTS, REST_REJECT } from './systems/rest';
export { WHISTLE_EVENTS } from './systems/whistle';
export { TREE_EVENTS } from './systems/chop';
export { SITE_EVENTS } from './systems/build';
export { BURN_EVENTS } from './systems/zombie-burn';
export { ZOMBIE_EVENTS } from './systems/zombies';
export { GRITON_EVENTS } from './systems/griton';
export { HORDE_EVENTS } from './systems/horde';
export { MYCELIUM_EVENTS, NODE_REASON } from './systems/mycelium';
export { COMBAT_EVENTS, COMBAT_REJECT } from './systems/combat';
export { GRAB_EVENTS } from './systems/grab';
export { TRAP_EVENTS } from './systems/traps';
export { TRAP_REJECT, TRAP_REJECT_KEYS } from './systems/trap-commands';
export { canRearm, canTest, inTrapReach, tripwireTileCount, wirePorts } from './core/trap-rules';
export { HIT } from './systems/damage';
export { EXPOSURE_EVENTS, EXPOSURE_SOURCE } from './systems/exposure';
export { ZSTATE, ZKIND } from './world/zombies';
export { AGENT_FLAG, MAX_AGENT_VIEWS, type AgentView } from './core/snapshot-agents';
export { createProjectileView, MAX_PROJECTILE_VIEWS, type ProjectileView } from './core/snapshot-projectiles';
export { createLightView, MAX_LIGHT_VIEWS, type LightView } from './core/snapshot-lights';
export { MAX_SITE_VIEWS, NO_INSIDE, type SiteView } from './core/snapshot-sites';
export { isBuilt, siteDef, wallsUp, type SiteDef } from './world/sites';
export { createFieldView, MAX_FIELD_CELLS, type FieldView } from './core/snapshot-fields';
export type { Farm } from './world/farm';
export {
  CHRONICLE_TEMPLATES,
  type ChronicleLine,
  type ChronicleParam,
  type ChronicleTemplate,
} from './chronicle/index';
export { createDescriber, type Describe } from './chronicle/describe';
export type { Command } from './core/commands';
export type { SimEvent, EventId, EventInput } from './core/events';
export type { Rng, RngStream } from './core/rng';

export const SIM_VERSION = 1;
