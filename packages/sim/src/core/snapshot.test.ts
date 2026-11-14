import { describe, expect, it } from 'vitest';
import { worldWith } from '../../tests/builders';
import { createFrame, readSnapshot, SNAPSHOT_BYTES, writeSnapshot } from './snapshot';

describe('snapshot', () => {
  it('lleva tick y posición del jugador cuando se escribe y se lee', () => {
    const world = worldWith({ tick: 12, player: { x: 1.5, y: -2.25 } });
    const buf = new ArrayBuffer(SNAPSHOT_BYTES);
    writeSnapshot(world, buf);
    const frame = createFrame();
    expect(readSnapshot(buf, frame)).toBe(true);
    expect(frame).toEqual({ tick: 12, playerX: 1.5, playerY: -2.25 });
  });

  it('rechaza el buffer cuando la versión no coincide', () => {
    const buf = new ArrayBuffer(SNAPSHOT_BYTES);
    writeSnapshot(worldWith(), buf);
    new DataView(buf).setUint16(0, 99, true);
    expect(readSnapshot(buf, createFrame())).toBe(false);
  });

  it('lanza cuando el buffer de salida es demasiado pequeño', () => {
    expect(() => writeSnapshot(worldWith(), new ArrayBuffer(4))).toThrow();
  });
});
