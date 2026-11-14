// Traducción por clave: `t('crop.wheat.name')`, `t('day.title', { day: 3 })`, plurales con `.one`/`.other`.
// La sim no traduce: solo emite tipos de evento. Traducen game y tools.
import type { Bundle } from '../schemas/index.ts';

export type TextParams = Readonly<Record<string, string | number>>;
export type Translate = (key: string, params?: TextParams) => string;

const PARAM = /\{(\w+)\}/g;

/** Idioma soportado más cercano a los pedidos (exacto, luego por idioma base); si no, el de referencia. */
export function resolveLocale(bundle: Pick<Bundle, 'i18n'>, requested: readonly string[]): string {
  const { locales, defaultLocale } = bundle.i18n;
  for (const want of requested) {
    if (locales.includes(want)) return want;
    const base = want.split('-')[0] ?? '';
    const match = locales.find((l) => l === base || l.split('-')[0] === base);
    if (match !== undefined) return match;
  }
  return defaultLocale;
}

/**
 * `t(key, params)`: interpola `{nombre}`; si `params.count` existe y hay `key.one`/`key.other`,
 * elige la forma con Intl.PluralRules. Clave ausente → `⟦key⟧` (visible, nunca vacío).
 */
export function createTranslator(bundle: Pick<Bundle, 'i18n' | 'text'>, locale: string): Translate {
  const table = bundle.text[locale] ?? bundle.text[bundle.i18n.defaultLocale] ?? {};
  const plural = new Intl.PluralRules(locale);
  return (key, params) => {
    let template = table[key];
    const count = params?.['count'];
    if (template === undefined && typeof count === 'number') {
      template = table[`${key}.${plural.select(count)}`] ?? table[`${key}.other`];
    }
    if (template === undefined) return `⟦${key}⟧`;
    if (params === undefined) return template;
    return template.replace(PARAM, (whole, name: string) => {
      const value = params[name];
      return value === undefined ? whole : String(value);
    });
  };
}
