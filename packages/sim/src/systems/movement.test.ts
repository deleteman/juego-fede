import { describe, expect, it } from 'vitest';
import { ctxFor, runTicks, TEST_CONTENT, wanderScript, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { tick } from '../tick';
import { applyCommand, type World } from '../world/world';
import { updateMovement } from './movement';

// Golden de movement solo, 1.000 ticks, seed 7, wanderScript. Si cambia, el commit explica por qué.
const GOLDEN_MOVEMENT = 3919000913;

function stepWith(world: World, dx: number, dy: number): void {
  applyCommand(world, { type: 'setMoveIntent', dx, dy });
  tick(world, ctxFor(world), [updateMovement]);
}

describe('movement', () => {
  it('avanza playerSpeed tiles por tick cuando el joystick está a fondo', () => {
    const world = worldWith({ player: { x: 2, y: 3 } });
    stepWith(world, 1, 0);
    expect([world.player.x, world.player.y]).toEqual([2 + TEST_CONTENT.config.playerSpeed, 3]);
  });

  it('sigue moviéndose cuando no llega un comando nuevo', () => {
    const world = worldWith();
    stepWith(world, 0, 1);
    tick(world, ctxFor(world), [updateMovement]);
    expect(world.player.y).toBeCloseTo(2 * TEST_CONTENT.config.playerSpeed);
  });

  it('se para cuando la intención es cero', () => {
    const world = worldWith();
    stepWith(world, 1, 1);
    const { x, y } = world.player;
    stepWith(world, 0, 0);
    expect([world.player.x, world.player.y]).toEqual([x, y]);
  });

  it('recorta la intención a longitud 1 cuando el comando es más largo', () => {
    const world = worldWith();
    stepWith(world, 30, 40);
    expect(Math.hypot(world.player.intentX, world.player.intentY)).toBeCloseTo(1);
    expect(Math.hypot(world.player.x, world.player.y)).toBeCloseTo(TEST_CONTENT.config.playerSpeed);
  });

  it('ignora componentes no finitos cuando el comando trae NaN o Infinity', () => {
    const world = worldWith();
    stepWith(world, Number.NaN, Number.POSITIVE_INFINITY);
    expect([world.player.x, world.player.y]).toEqual([0, 0]);
  });

  it('da el mismo hash cuando el seed es 7 y pasan 1.000 ticks', () => {
    const run = (): number => hashWorld(runTicks(7, 1000, { systems: [updateMovement], script: wanderScript }));
    expect(run()).toBe(run());
    expect(run()).toBe(GOLDEN_MOVEMENT);
  });
});
