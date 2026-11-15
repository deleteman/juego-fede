import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../packages/content/src/index';
import { hashWorld } from '../../packages/sim/src/index';
import { simulate } from '../../packages/tools/src/simulate';
import { checkInvariants, createInvariantState, observeEvents } from './invariants';
import { scriptedPlayer } from './scripted-player';

const DAYS = 100;

function run(seed: number): { hash: number; failures: string[] } {
  const state = createInvariantState();
  const failures: string[] = [];
  const world = simulate({
    seed,
    days: DAYS,
    content: CONTENT,
    script: scriptedPlayer(CONTENT.config.ticksPerDay),
    onTick: (_w, events) => observeEvents(events, state),
    onDay: (w) => failures.push(...checkInvariants(w, state)),
  });
  return { hash: hashWorld(world), failures };
}

describe('simulación de 100 días', () => {
  it('cumple todos los invariantes cada día cuando juega el jugador scripteado', () => {
    expect(run(7).failures).toEqual([]);
  });

  it('da el mismo hash cuando se repite con el mismo seed', () => {
    expect(run(7).hash).toBe(run(7).hash);
  });
});
