import { describe, expect, it } from 'vitest';
import { commandPayloadSize, readCommand, writeCommand, type Command } from './commands';

function roundTrip(command: Command): Command | undefined {
  const view = new DataView(new ArrayBuffer(1 + commandPayloadSize(command)));
  const end = writeCommand(view, 0, command);
  expect(end).toBe(view.byteLength);
  const read = readCommand(view, 0);
  expect(read?.next).toBe(view.byteLength);
  return read?.command;
}

/** Labor de tile como se guardaba en v17: opcode, x u16, y u16 y, si es plant, el cultivo; sin herramienta. */
function v17(op: number, x: number, y: number, crop = ''): DataView {
  const bytes = [op, x & 0xff, x >> 8, y & 0xff, y >> 8];
  if (op === 3) bytes.push(crop.length, ...[...crop].map((c) => c.charCodeAt(0)));
  return new DataView(new Uint8Array(bytes).buffer);
}

describe('commands', () => {
  it('conserva la herramienta en la ida y vuelta cuando la labor es de tile', () => {
    expect(roundTrip({ type: 'till', x: 3, y: 4, tool: 'shovel' })).toEqual({
      type: 'till',
      x: 3,
      y: 4,
      tool: 'shovel',
    });
    const plant: Command = { type: 'plant', x: 1, y: 2, crop: 'wheat', tool: 'hands' };
    expect(roundTrip(plant)).toEqual(plant);
    expect(roundTrip({ type: 'ignite', x: 0, y: 0, tool: 'axe' })).toEqual({ type: 'ignite', x: 0, y: 0, tool: 'axe' });
  });

  it('da la pala a labrar y las manos al resto cuando el guardado es anterior a v18', () => {
    expect(readCommand(v17(2, 5, 6), 0, 17)).toEqual({
      command: { type: 'till', x: 5, y: 6, tool: 'shovel' },
      next: 5,
    });
    expect(readCommand(v17(3, 5, 6, 'wheat'), 0, 17)?.command).toEqual({
      type: 'plant',
      x: 5,
      y: 6,
      crop: 'wheat',
      tool: 'hands',
    });
    expect(readCommand(v17(10, 1, 1), 0, 17)?.command).toEqual({ type: 'pickup', x: 1, y: 1, tool: 'hands' });
    expect(readCommand(v17(13, 1, 1), 0, 17)?.command).toEqual({ type: 'lime', x: 1, y: 1, tool: 'hands' });
  });
});
