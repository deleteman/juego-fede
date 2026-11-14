import { z } from 'zod';
import { textKey } from './common.ts';

export const textSchema = z
  .record(
    textKey,
    z
      .string()
      .min(1)
      .describe('Texto visible. `{nombre}` se interpola; los plurales usan claves hermanas `.one` y `.other`'),
  )
  .describe('Textos por clave; cada archivo de data/text/<locale>/ aporta un grupo y se fusionan');

export type TextTable = z.infer<typeof textSchema>;
