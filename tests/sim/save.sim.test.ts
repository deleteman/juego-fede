// Hecho de la 1.5 (parte headless): guardar y cargar en el día 30 da el mismo hash, y las dos ramas siguen iguales.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../packages/content/src/index';
import {
  applyCommand,
  createCtx,
  deserialize,
  hashWorld,
  serialize,
  tick,
  type World,
} from '../../packages/sim/src/index';
import { simulate } from '../../packages/tools/src/simulate';
import { scriptedPlayer } from './scripted-player';

const TPD = CONTENT.config.ticksPerDay;
const script = scriptedPlayer(TPD);

function advance(world: World, days: number): World {
  const ctx = createCtx(world, CONTENT);
  for (let i = 0; i < days * TPD; i++) {
    const cmd = script(world.tick);
    if (cmd !== null) applyCommand(world, cmd);
    tick(world, ctx);
  }
  return world;
}

describe('guardado en el día 30', () => {
  it('da el mismo hash al cargar y las dos ramas coinciden 10 días después', () => {
    const original = simulate({ seed: 7, days: 30, content: CONTENT, script });
    const loaded = deserialize(serialize(original));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(hashWorld(loaded.world)).toBe(hashWorld(original));
    expect(hashWorld(advance(loaded.world, 10))).toBe(hashWorld(advance(original, 10)));
  });
});
