// Registro de tipos de contenido: dónde viven sus JSON y con qué esquema se validan.
import type { Config } from './config.ts';
import type { Crop } from './crop.ts';
import type { I18n } from './i18n.ts';
import type { TextTable } from './text.ts';

export { cropSchema, type Crop } from './crop.ts';
export { configSchema, type Config } from './config.ts';
export { i18nSchema, type I18n } from './i18n.ts';
export { textSchema, type TextTable } from './text.ts';

/** Forma del bundle compilado; es el `Content` que reciben sim y game. */
export type Bundle = {
  readonly config: Config;
  readonly i18n: I18n;
  readonly crops: Readonly<Record<string, Crop>>;
  /** Textos por idioma; todos tienen las mismas claves que `i18n.defaultLocale`. */
  readonly text: Readonly<Record<string, TextTable>>;
};
