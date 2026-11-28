import { describe, expect, it } from 'vitest';
import { ctxFor, runTicks, TEST_CONTENT, wanderScript, worldWith } from '../../tests/builders';
import { hashWorld } from '../core/hash';
import { tick } from '../tick';
import { invalidateTreeLayers, treeAt, treeLayers } from '../world/trees';
import { applyCommand, type World } from '../world/world';
import { updateMovement } from './movement';

const C = TEST_CONTENT;
const W = C.terrain.width;
const HOUSE = C.sites['house'];
if (HOUSE === undefined) throw new Error('falta el solar house en content');

/** Primera base de árbol (tronco o arbusto) con la casilla de debajo libre de árboles. */
function treeTile(trunk: boolean): [number, number] {
  for (let i = W; i < C.terrain.tree.length - W; i++) {
    if (treeAt(C, i)?.trunk === trunk && treeAt(C, i + W) === undefined && (C.terrain.blocked[i + W] ?? 0) === 0)
      return [i % W, Math.floor(i / W)];
  }
  throw new Error('no hay árbol así en el mapa de test');
}

/** Sube cuatro ticks desde justo debajo de la fila `y`; devuelve cuánto queda por debajo de ella (≥ 1 = no entró). */
/** Huella [x0, y0, x1, y1] (1/16 de tile) de lo que choca en (x, y) en este mundo. */
function boxOf(world: World, x: number, y: number): number[] {
  const l = treeLayers(world.trees, C);
  return [...l.box.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
}

function climbInto(world: World, y: number): number {
  for (let k = 0; k < 4; k++) stepWith(world, 0, -1);
  return world.player.y - y;
}

// Golden de movement solo, 1.000 ticks, seed 7, wanderScript. Si cambia, el commit explica por qué.
const GOLDEN_MOVEMENT = 2413250965;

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

  it('no atraviesa un muro alzado y resbala a lo largo de él', () => {
    // La fachada de la casa en pie (fila y 8) delante del jugador, que sube en diagonal.
    const world = worldWith({ player: { x: 2.5, y: 9.1 } });
    world.sites.stage[0] = TEST_CONTENT.sites['house']?.stages.length ?? 0;
    stepWith(world, 1, -1);
    const k = TEST_CONTENT.config.playerSpeed * Math.SQRT1_2;
    expect(world.player.x).toBeCloseTo(2.5 + k);
    expect(world.player.y).toBeCloseTo(9, 2); // pegado al muro: llega al borde de su casilla y no lo pasa
  });

  it('llega con el pie hasta el borde de la huella cuando el paso la cruzaría', () => {
    const [x, y] = treeTile(true);
    const probe = worldWith();
    const [x0 = 0, y0 = 0, , y1 = 16] = boxOf(probe, x, y);
    const hw = Math.round(C.config.footHalfWidth * 16) / 16; // los pies van en píxeles enteros
    const world = worldWith({ player: { x: x - 0.3, y: y + (y0 + y1) / 32 } });
    stepWith(world, 1, 0);
    expect(world.player.x + hw).toBeLessThan(x + x0 / 16);
    expect(world.player.x + hw).toBeCloseTo(x + x0 / 16, 2);
  });

  it('pasa al lado de un tronco por donde su huella no llega', () => {
    const [x, y] = treeTile(true);
    const [, , x1 = 16] = boxOf(worldWith(), x, y);
    const hw = C.config.footHalfWidth;
    // Por la franja de la derecha de su casilla, fuera de la huella: sube sin chocar.
    const world = worldWith({ player: { x: x + x1 / 16 + hw + 0.02, y: y + 1.1 } });
    expect(climbInto(world, y)).toBeLessThan(0);
  });

  it('sale de un muro que se alzó donde estaba', () => {
    // De pie en el muro lateral derecho (x 8) cuando se terminan las paredes: camina hacia fuera.
    const world = worldWith({ player: { x: 8.5, y: 5.5 } });
    world.sites.stage[0] = TEST_CONTENT.sites['house']?.stages.length ?? 0;
    for (let k = 0; k < 4; k++) stepWith(world, 1, 0);
    expect(world.player.x).toBeGreaterThan(9);
  });

  it('entra por la puerta: el tile de la puerta no es muro', () => {
    const [dx, dy] = TEST_CONTENT.sites['house']?.door ?? [0, 0];
    const world = worldWith({ player: { x: dx + 0.5, y: dy + 1.1 } });
    world.sites.stage[0] = TEST_CONTENT.sites['house']?.stages.length ?? 0;
    for (let k = 0; k < 4; k++) stepWith(world, 0, -1);
    expect(world.player.y).toBeLessThan(dy);
  });

  it('no atraviesa un muñón de la ruina cuando el solar está sin empezar', () => {
    // Una casilla sólida de la ruina con la de debajo libre.
    const ruin = HOUSE.solids[0] ?? [];
    const free = (x: number, y: number): boolean => !ruin.some(([a, b]) => a === x && b === y);
    const [x, y, x0 = 0, , x1 = 16, y1 = 16] = ruin.find(([a, b]) => free(a, b + 1)) ?? [0, 0];
    const world = worldWith({ player: { x: x + (x0 + x1) / 32, y: y + 1.1 } });
    // Se para en el borde de abajo de la huella del muñón, no en el de su casilla.
    expect(climbInto(world, y)).toBeCloseTo(y1 / 16, 2);
  });

  it('no atraviesa los muebles de la casa en pie', () => {
    const [bx, by] = HOUSE.bed;
    const world = worldWith({ player: { x: bx + 0.5, y: by + 1.1 } });
    world.sites.stage[0] = HOUSE.stages.length;
    expect(climbInto(world, by)).toBeGreaterThanOrEqual(1);
  });

  it('no atraviesa el tronco de un árbol en pie', () => {
    const [x, y] = treeTile(true);
    const world = worldWith({ player: { x: x + 0.5, y: y + 1.1 } });
    const [, , , y1 = 16] = boxOf(world, x, y);
    expect(climbInto(world, y)).toBeCloseTo(y1 / 16, 2); // pegado al pie del tronco
    expect(y1).toBeLessThan(16); // la huella es más pequeña que la casilla
  });

  it('pasa por donde estaba el tronco cuando el árbol está talado', () => {
    const [x, y] = treeTile(true);
    const world = worldWith({ player: { x: x + 0.5, y: y + 1.1 } });
    world.trees.chopped[y * W + x] = treeAt(C, y * W + x)?.fell?.hits ?? 0;
    invalidateTreeLayers(world.trees);
    expect(climbInto(world, y)).toBeLessThan(1);
  });

  it('atraviesa un arbusto: no tiene tronco', () => {
    const [x, y] = treeTile(false);
    const world = worldWith({ player: { x: x + 0.5, y: y + 1.1 } });
    expect(climbInto(world, y)).toBeLessThan(1);
  });

  it('sale del mapa sin chocar: fuera no hay muros', () => {
    const world = worldWith({ player: { x: 0.1, y: 0.1 } });
    stepWith(world, -1, 0);
    expect(world.player.x).toBeLessThan(0);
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
