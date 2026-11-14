import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { i18nSchema } from './i18n.ts';

const example: unknown = JSON.parse(readFileSync(new URL('../data/config/i18n.json', import.meta.url), 'utf8'));

describe('i18n', () => {
  it('valida el ejemplo cuando el JSON es el de data/config/i18n.json', () => {
    expect(i18nSchema.safeParse(example).success).toBe(true);
  });

  it('falla cuando defaultLocale no está en locales o el código está mal escrito', () => {
    expect(i18nSchema.safeParse({ defaultLocale: 'es', locales: ['en'] }).success).toBe(false);
    expect(i18nSchema.safeParse({ defaultLocale: 'ES', locales: ['ES'] }).success).toBe(false);
  });
});
