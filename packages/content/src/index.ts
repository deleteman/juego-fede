// Bundle de contenido congelado, compilado por `pnpm content:build` desde data/.
import { BUNDLE } from '../generated/bundle.ts';
import type { Bundle } from '../schemas/index.ts';
import { deepFreeze } from './freeze.ts';

export type {
  Bundle as Content,
  Component,
  ComponentBehavior,
  TrapsConfig,
  Config,
  Crop,
  FieldsConfig,
  I18n,
  Item,
  Recipe,
  RenderConfig,
  Season,
  Site,
  SiteStage,
  Station,
  StorageConfig,
  Store,
  TextTable,
  Vendor,
  Weapon,
  CombatConfig,
  FarmVerb,
  WeatherSeason,
  ZombiesConfig,
} from '../schemas/index.ts';
export {
  COMPONENT_BEHAVIORS,
  COMPONENT_INPUTS,
  FARM_VERBS,
  HANDS,
  POWER_PORT,
  SEASONS,
  WIND_DIRS,
} from '../schemas/index.ts';
export { createTranslator, resolveLocale, type TextParams, type Translate } from './i18n.ts';
export type { CropId } from '../generated/bundle.ts';

export const CONTENT_VERSION = 1;

export const CONTENT: Bundle = deepFreeze(BUNDLE);
