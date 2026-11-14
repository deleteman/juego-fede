// Bundle de contenido congelado, compilado por `pnpm content:build` desde data/.
import { BUNDLE } from '../generated/bundle.ts';
import type { Bundle } from '../schemas/index.ts';
import { deepFreeze } from './freeze.ts';

export type { Bundle as Content, Config, Crop, TextTable } from '../schemas/index.ts';
export type { CropId } from '../generated/bundle.ts';

export const CONTENT_VERSION = 1;

export const CONTENT: Bundle = deepFreeze(BUNDLE);
