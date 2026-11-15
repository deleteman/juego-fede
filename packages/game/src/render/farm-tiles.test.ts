import { CONTENT } from '@barbecho/content';
import { FARM_FLAG } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { cropFrame, farmFrames, NO_FRAME } from './farm-tiles';
import { frameOf } from './sheet';

const frames = farmFrames(CONTENT);
const tomato = CONTENT.cropOrder.indexOf('tomato') + 1;
const sunflower = CONTENT.cropOrder.indexOf('sunflower') + 1;

describe('farm-tiles', () => {
  it('no dibuja nada cuando el tile no está labrado ni sembrado', () => {
    expect(cropFrame(frames, 0, 0)).toBe(NO_FRAME);
  });

  it('dibuja la tierra labrada cuando está labrado y vacío', () => {
    expect(cropFrame(frames, 0, FARM_FLAG.tilled)).toBe(CONTENT.render.tilled);
  });

  it('dibuja la fase de crecimiento y, al estar listo, el icono de su objeto', () => {
    expect(cropFrame(frames, tomato, FARM_FLAG.tilled | 1)).toBe(CONTENT.render.growing[1]);
    expect(cropFrame(frames, tomato, FARM_FLAG.tilled | 3)).toBe(CONTENT.render.items['tomato']);
  });

  it('resuelve los sprites propios a la fila extra de la hoja combinada', () => {
    expect(cropFrame(frames, sunflower, 3)).toBe(frameOf('custom:sunflower'));
    expect(frameOf('custom:sunflower')).toBeGreaterThanOrEqual(49 * 22);
    expect(() => frameOf('custom:dragon')).toThrow();
  });
});
