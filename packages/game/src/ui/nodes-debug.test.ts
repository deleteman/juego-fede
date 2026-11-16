import { createFrame, NODE_CROP } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { createNodesSummary, nodesLine, summarizeNodes } from './nodes-debug';

describe('nodes-debug', () => {
  it('dice «nodos 0» cuando la granja no tiene nodos', () => {
    const frame = createFrame(4, 4);
    expect(nodesLine(summarizeNodes(frame, createNodesSummary()))).toBe('nodos 0');
  });

  it('cuenta los nodos y da el más cercano al jugador', () => {
    const frame = createFrame(8, 8);
    frame.farmCrop[0] = NODE_CROP; // (0,0)
    frame.farmCrop[6 * 8 + 5] = NODE_CROP; // (5,6)
    frame.farmCrop[9] = 3; // un cultivo no cuenta
    frame.playerX = 4.5;
    frame.playerY = 5;
    expect(nodesLine(summarizeNodes(frame, createNodesSummary()))).toBe('nodos 2 · más cercano 5,6');
  });
});
