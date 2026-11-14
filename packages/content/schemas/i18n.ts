import { z } from 'zod';

export const locale = z
  .string()
  .regex(/^[a-z]{2}(-[A-Z]{2})?$/, 'código BCP 47 corto, p. ej. es o pt-BR')
  .describe('Idioma; cada uno tiene su carpeta data/text/<locale>/');

export const i18nSchema = z
  .strictObject({
    defaultLocale: locale.describe('Idioma de referencia: los demás deben tener exactamente sus claves'),
    locales: z.array(locale).min(1).describe('Idiomas disponibles, incluido el de referencia'),
  })
  .refine((v) => v.locales.includes(v.defaultLocale), {
    message: 'defaultLocale debe estar en locales',
    path: ['defaultLocale'],
  })
  .describe('Idiomas del juego (data/config/i18n.json)');

export type I18n = z.infer<typeof i18nSchema>;
