import { CONTENT } from '@barbecho/content';
import { FARM_FLAG, GROUND_FLAG, NODE_CROP } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { cropFrame, farmFrames, groundFrame, NO_FRAME, soilFrame } from './farm-tiles';
import { frameOf } from './sheet';

const frames = farmFrames(CONTENT);
const tomato = CONTENT.cropOrder.indexOf('tomato') + 1;
const sunflower = CONTENT.cropOrder.indexOf('sunflower') + 1;
const tilled = CONTENT.render.tilled;
const T = FARM_FLAG.tilled;
const W = FARM_FLAG.withered;

describe('farm-tiles', () => {
  it('dibuja un nodo de micelio con el sprite de restos y sin tierra labrada', () => {
    expect(cropFrame(frames, NODE_CROP, 0)).toBe(frameOf(CONTENT.render.withered));
    expect(soilFrame(frames, 0, 0, 0)).toBe(NO_FRAME);
  });

  it('dibuja ceniza en lo que arde y en lo quemado, y si no la cal', () => {
    expect(groundFrame(frames, 0)).toBe(NO_FRAME);
    expect(groundFrame(frames, GROUND_FLAG.burning)).toBe(frameOf(CONTENT.render.ash));
    expect(groundFrame(frames, GROUND_FLAG.ash | GROUND_FLAG.limed)).toBe(frameOf(CONTENT.render.ash));
    expect(groundFrame(frames, GROUND_FLAG.limed)).toBe(frameOf(CONTENT.render.limed));
  });

  it('no dibuja nada cuando el tile no está labrado ni sembrado', () => {
    expect(cropFrame(frames, 0, 0)).toBe(NO_FRAME);
    expect(soilFrame(frames, 0, FARM_FLAG.tilled, FARM_FLAG.tilled)).toBe(NO_FRAME);
  });

  it('dibuja la tierra labrada cuando está labrado, también bajo un cultivo', () => {
    expect(soilFrame(frames, FARM_FLAG.tilled, 0, 0)).toBe(frameOf(tilled.single));
    expect(soilFrame(frames, FARM_FLAG.tilled | 2, 0, 0)).toBe(frameOf(tilled.single));
    expect(cropFrame(frames, 0, FARM_FLAG.tilled)).toBe(NO_FRAME);
  });

  it('une en hilera los tiles labrados vecinos en horizontal, con o sin restos', () => {
    const row = [0, T, T, T, 0, T, T, 0, W, T, 0];
    const at = (i: number): number => soilFrame(frames, row[i] ?? 0, row[i - 1] ?? 0, row[i + 1] ?? 0);
    expect([1, 2, 3].map(at)).toEqual([tilled.left, tilled.middle, tilled.right].map(frameOf));
    expect([5, 6].map(at)).toEqual([tilled.left, tilled.right].map(frameOf));
    expect([8, 9].map(at)).toEqual([tilled.left, tilled.right].map(frameOf));
    expect(at(0)).toBe(NO_FRAME);
  });

  it('dibuja la fase de crecimiento de cada cultivo y su sprite de listo', () => {
    const r = CONTENT.render.crops;
    expect(cropFrame(frames, tomato, FARM_FLAG.tilled | 1)).toBe(frameOf(r['tomato']?.growing[1] ?? ''));
    expect(cropFrame(frames, tomato, FARM_FLAG.tilled | 3)).toBe(frameOf(r['tomato']?.ready ?? ''));
    expect(cropFrame(frames, sunflower, 0)).toBe(frameOf(r['sunflower']?.growing[0] ?? ''));
  });

  it('dibuja los restos secos sobre la tierra cuando el cultivo se marchitó', () => {
    expect(cropFrame(frames, 0, FARM_FLAG.withered)).toBe(frameOf(CONTENT.render.withered));
    expect(soilFrame(frames, FARM_FLAG.withered, 0, 0)).toBe(frameOf(tilled.single));
  });

  it('distingue cada fase, el listo y los restos de un mismo cultivo', () => {
    const w = frameOf(CONTENT.render.withered);
    for (const id of CONTENT.cropOrder) {
      const c = CONTENT.render.crops[id];
      expect(c, id).toBeDefined();
      const all = [...(c?.growing ?? []), c?.ready ?? ''].map(frameOf);
      expect(new Set(all).size, id).toBe(4);
      expect(all, id).not.toContain(w);
    }
  });

  it('resuelve pack:índice con el desplazamiento de su pack y los propios al final', () => {
    const packs = Object.values(CONTENT.render.packs);
    const total = packs.reduce((a, p) => a + p.cols * p.rows, 0);
    expect(frameOf('tiny-town:0')).toBe(0);
    expect(frameOf('tiny-farm:5')).toBe(12 * 11 + 5);
    expect(frameOf('custom:sunflower')).toBeGreaterThanOrEqual(total);
    expect(() => frameOf('custom:dragon')).toThrow();
    expect(() => frameOf('otro:1')).toThrow();
  });

  it('tiene definido cada sprite propio que nombra render.json', () => {
    const r = CONTENT.render;
    const refs = [
      r.player,
      ...Object.values(r.tilled),
      r.pile,
      r.coin,
      ...Object.values(r.items),
      ...Object.values(r.places),
    ];
    for (const ref of refs.filter((x) => x.startsWith('custom:'))) expect(() => frameOf(ref)).not.toThrow();
  });
});
