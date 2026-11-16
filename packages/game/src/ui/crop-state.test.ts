import { CONTENT, createTranslator } from '@barbecho/content';
import { FARM_FLAG, NODE_CROP } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { cropState, cropStateSig } from './crop-state';

const t = createTranslator(CONTENT, CONTENT.i18n.defaultLocale);
const tomato = CONTENT.cropOrder.indexOf('tomato') + 1;
const name = t(CONTENT.crops['tomato']?.nameKey ?? '');

describe('crop-state', () => {
  it('no dice nada cuando el tile no tiene cultivo ni restos', () => {
    expect(cropState(0, FARM_FLAG.tilled, CONTENT, t)).toBe('');
    expect(cropStateSig(0, FARM_FLAG.tilled)).toBe(0);
  });

  it('dice que es un nodo de micelio cuando el tile lleva NODE_CROP', () => {
    expect(cropState(NODE_CROP, 0, CONTENT, t)).toBe(t('ui.crop.node'));
  });

  it('nombra el cultivo y su fase, y lo que le falta cuando tiene sed', () => {
    expect(cropState(tomato, 1, CONTENT, t)).toBe(`${name}: ${t('ui.crop.stage.1')}`);
    expect(cropState(tomato, 0 | FARM_FLAG.thirsty, CONTENT, t)).toBe(
      `${name}: ${t('ui.crop.stage.0')}, ${t('ui.crop.need.thirsty')}`,
    );
  });

  it('distingue listo de pasándose cuando la frescura en la planta baja', () => {
    expect(cropState(tomato, 3, CONTENT, t)).toContain(t('ui.crop.stage.3'));
    expect(cropState(tomato, 3 | FARM_FLAG.overripe, CONTENT, t)).toContain(t('ui.crop.stage.overripe'));
    expect(cropStateSig(tomato, 3)).not.toBe(cropStateSig(tomato, 3 | FARM_FLAG.overripe));
  });

  it('lee los restos de un cultivo marchito', () => {
    expect(cropState(0, FARM_FLAG.withered, CONTENT, t)).toBe(t('ui.crop.remains'));
    expect(cropStateSig(0, FARM_FLAG.withered)).not.toBe(0);
  });
});
