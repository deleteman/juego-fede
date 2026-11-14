// Piezas compartidas por los esquemas de contenido.
import { z } from 'zod';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export const LEVELS = ['low', 'medium', 'high'] as const;

export const entityId = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'kebab-case')
  .describe('Id estable en kebab-case; coincide con el nombre del archivo y nunca se renombra');

export const textKey = z
  .string()
  .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'clave con puntos, p. ej. crop.wheat.name')
  .describe('Clave de un texto en data/text');

/** Campos para retirar una entidad sin renombrarla. */
export const deprecation = {
  deprecated: z.boolean().optional().describe('Retirada: se mantiene para guardados antiguos'),
  replacedBy: entityId.optional().describe('Id que la sustituye cuando está retirada'),
};
