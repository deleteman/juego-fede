// Registro de tipos de contenido: dónde viven sus JSON y con qué esquema se validan.
import type { Config } from './config.ts';
import type { Crop } from './crop.ts';
import type { I18n } from './i18n.ts';
import type { SEASONS } from './common.ts';
import type { TextTable } from './text.ts';
import type { WeatherSeason } from './weather.ts';

export { cropSchema, type Crop } from './crop.ts';
export { configSchema, type Config } from './config.ts';
export { i18nSchema, type I18n } from './i18n.ts';
export { textSchema, type TextTable } from './text.ts';
export { weatherSchema, WIND_DIRS, type WeatherSeason } from './weather.ts';
export { SEASONS } from './common.ts';
export type Season = (typeof SEASONS)[number];

/** Forma del bundle compilado; es el `Content` que reciben sim y game. */
export type Bundle = {
  readonly config: Config;
  readonly i18n: I18n;
  readonly crops: Readonly<Record<string, Crop>>;
  /** Clima por estación; están las cuatro. */
  readonly weather: Readonly<Record<Season, WeatherSeason>>;
  /** Textos por idioma; todos tienen las mismas claves que `i18n.defaultLocale`. */
  readonly text: Readonly<Record<string, TextTable>>;
};
