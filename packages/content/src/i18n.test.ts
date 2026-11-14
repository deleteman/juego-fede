import { describe, expect, it } from 'vitest';
import { createTranslator, resolveLocale } from './i18n.ts';

const bundle = {
  i18n: { defaultLocale: 'es', locales: ['es', 'pt-BR'] },
  text: {
    es: {
      'crop.wheat.name': 'Trigo',
      'day.title': 'Día {day} de {season}',
      'harvest.count.one': '{count} cosecha',
      'harvest.count.other': '{count} cosechas',
    },
    'pt-BR': { 'crop.wheat.name': 'Trigo', 'day.title': 'Dia {day}' },
  },
};

describe('i18n', () => {
  it('devuelve el texto cuando la clave existe', () => {
    expect(createTranslator(bundle, 'es')('crop.wheat.name')).toBe('Trigo');
  });

  it('interpola parámetros y deja intactos los que faltan', () => {
    expect(createTranslator(bundle, 'es')('day.title', { day: 3 })).toBe('Día 3 de {season}');
  });

  it('elige la forma plural cuando se pasa count', () => {
    const t = createTranslator(bundle, 'es');
    expect(t('harvest.count', { count: 1 })).toBe('1 cosecha');
    expect(t('harvest.count', { count: 4 })).toBe('4 cosechas');
  });

  it('marca la clave cuando no existe', () => {
    expect(createTranslator(bundle, 'es')('nope.key')).toBe('⟦nope.key⟧');
  });

  it('usa el idioma de referencia cuando el pedido no existe en el bundle', () => {
    expect(createTranslator(bundle, 'fr')('crop.wheat.name')).toBe('Trigo');
  });

  it('resuelve el idioma por coincidencia exacta, por idioma base o por defecto', () => {
    expect(resolveLocale(bundle, ['pt-BR'])).toBe('pt-BR');
    expect(resolveLocale(bundle, ['pt-PT'])).toBe('pt-BR');
    expect(resolveLocale(bundle, ['es-AR'])).toBe('es');
    expect(resolveLocale(bundle, ['fr-FR', 'de'])).toBe('es');
  });
});
