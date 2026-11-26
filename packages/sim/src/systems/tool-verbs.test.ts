import { FARM_VERBS, HANDS, type FarmVerb } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { TEST_CONTENT } from '../../tests/builders';
import { CHRONICLE_TEMPLATES } from '../chronicle';
import type { Command } from '../core/commands';
import type { SimEvent } from '../core/events';
import { createCtx, tick } from '../tick';
import { applyCommand, createWorld } from '../world/world';
import { TOOL_EVENTS, TOOL_REJECT } from './tool-commands';
import { allows, TOOL_CODE, toolCode } from './tool-verbs';

const TOOLS = [HANDS, ...TEST_CONTENT.combat.kit, 'nada'];

function commandFor(verb: FarmVerb, tool: string): Command {
  return verb === 'plant' ? { type: verb, x: 16, y: 3, crop: 'wheat', tool } : { type: verb, x: 16, y: 3, tool };
}

/** Eventos del tick en que se aplica `cmd` sin ningún sistema: solo el comando. */
function eventsOf(cmd: Command): { events: readonly SimEvent[]; tilled: number } {
  const world = createWorld(7, TEST_CONTENT);
  world.player.x = 15.5; // fuera de la huella de la casa, en el centro de su tile
  world.player.y = 3.5;
  const ctx = createCtx(world, TEST_CONTENT);
  applyCommand(world, cmd);
  tick(world, ctx, []);
  return { events: [...ctx.events], tilled: world.farm.tilled[3 * world.farm.width + 16] ?? 0 };
}

const toolRejection = (events: readonly SimEvent[]): SimEvent | undefined =>
  events.find(
    (e) =>
      e.type === TOOL_EVENTS.rejected &&
      (e.actors[0] === TOOL_REJECT.wrongTool || e.actors[0] === TOOL_REJECT.unknownTool),
  );

describe('tool-verbs', () => {
  it('la pala labra; las manos siembran, riegan, cosechan, recogen, encalan, prenden y levantan; el hacha tala', () => {
    expect(FARM_VERBS.filter((v) => allows(TEST_CONTENT, 'shovel', v))).toEqual(['till']);
    expect(FARM_VERBS.filter((v) => allows(TEST_CONTENT, HANDS, v))).toEqual([
      'plant',
      'water',
      'harvest',
      'pickup',
      'lime',
      'ignite',
      'build',
    ]);
    expect(FARM_VERBS.filter((v) => allows(TEST_CONTENT, 'axe', v))).toEqual(['chop']);
    for (const tool of ['slingshot', 'firecracker', 'nada'])
      expect(
        FARM_VERBS.some((v) => allows(TEST_CONTENT, tool, v)),
        tool,
      ).toBe(false);
  });

  for (const verb of FARM_VERBS) {
    it(`deja pasar o rechaza «${verb}» según la herramienta del comando`, () => {
      for (const tool of TOOLS) {
        const rejection = toolRejection(eventsOf(commandFor(verb, tool)).events);
        if (allows(TEST_CONTENT, tool, verb)) {
          expect(rejection, `${verb} con ${tool}`).toBeUndefined();
        } else {
          const reason = tool === 'nada' ? TOOL_REJECT.unknownTool : TOOL_REJECT.wrongTool;
          expect(rejection?.actors, `${verb} con ${tool}`).toEqual([
            reason,
            FARM_VERBS.indexOf(verb),
            toolCode(TEST_CONTENT, tool),
          ]);
        }
      }
    });
  }

  it('no labra cuando el comando llega con las manos, y sí con la pala', () => {
    expect(eventsOf({ type: 'till', x: 16, y: 3, tool: HANDS }).tilled).toBe(0);
    expect(eventsOf({ type: 'till', x: 16, y: 3, tool: 'shovel' }).tilled).toBe(1);
  });

  it('cuenta en la Crónica con qué herramienta no se hace el verbo', () => {
    const e = toolRejection(eventsOf({ type: 'harvest', x: 16, y: 3, tool: 'shovel' }).events);
    if (e === undefined) throw new Error('no hubo rechazo');
    expect(CHRONICLE_TEMPLATES[e.type]?.(e, TEST_CONTENT)).toEqual({
      key: 'chronicle.tool.rejected.wrong-tool.harvest',
      params: { tool: { key: 'weapon.shovel.definite' } },
    });
    expect(toolCode(TEST_CONTENT, HANDS)).toBe(TOOL_CODE.hands);
  });
});
