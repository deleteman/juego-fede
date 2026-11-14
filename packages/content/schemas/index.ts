// Registro de tipos de contenido: dónde viven sus JSON y con qué esquema se validan.
import type { Config } from './config.ts';
import type { Crop } from './crop.ts';
import type { TextTable } from './text.ts';

export { cropSchema, type Crop } from './crop.ts';
export { configSchema, type Config } from './config.ts';
export { textSchema, type TextTable } from './text.ts';

/** Forma del bundle compilado; es el `Content` que reciben sim y game. */
export type Bundle = {
  readonly config: Config;
  readonly crops: Readonly<Record<string, Crop>>;
  readonly text: TextTable;
};
