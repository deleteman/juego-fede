// Presupuesto en docs/PERF-BUDGETS.md (fila "evaluateTraps"); lo compara `pnpm bench:check`.
// Peor caso: 50 componentes en 8 cadenas (placa Y fotocélula → temporizador → foso, con batería) más un NO con su batería,
// de noche (todo lo eléctrico gasta), con 300 errantes repartidos que pisan las placas, rearmadas en cada vuelta.
import { test } from 'vitest';
import { contentWithWalls, stockFor } from '../../tests/builders';
import type { Command } from '../core/commands';
import { createCtx, tick } from '../tick';
import { applyCommand, createWorld } from '../world/world';
import { spawnErrante } from './zombies-sense';
import { updateTraps } from './traps';

const content = contentWithWalls(64, 64, []);
const world = createWorld(7, content);
const ctx = createCtx(world, content);

function run(command: Command, x: number, y: number): number {
  world.player.x = x + 0.5;
  world.player.y = y + 1.5;
  stockFor(world, ctx, command);
  applyCommand(world, command);
  tick(world, ctx, []);
  return world.traps.id[world.traps.count - 1] ?? 0;
}
const place = (component: string, x: number, y: number): number =>
  run({ type: 'trapPlace', component, x, y, x2: x, y2: y }, x, y);
const wire = (from: number, to: number, port: string, x: number, y: number): void => {
  run({ type: 'trapWire', from, to, port }, x, y);
};

for (let c = 0; c < 8; c++) {
  const y = 4 + c * 7;
  const plate = place('pressure-plate', 4, y);
  const cell = place('photocell', 5, y);
  const and = place('logic-and', 6, y);
  const timer = place('timer', 7, y);
  const pit = place('pit', 8, y);
  const bat = place('battery', 6, y + 2);
  wire(bat, cell, 'power', 5, y);
  wire(bat, and, 'power', 6, y);
  wire(bat, timer, 'power', 7, y);
  wire(plate, and, 'a', 6, y);
  wire(cell, and, 'b', 6, y);
  wire(and, timer, 'in', 7, y);
  wire(timer, pit, 'in', 8, y);
}
const notA = place('logic-not', 30, 30);
const bat = place('battery', 31, 31);
wire(bat, notA, 'power', 30, 30);
world.player.x = 60.5;
world.player.y = 60.5;
if (world.traps.count !== 50) throw new Error(`traps.bench: ${world.traps.count} componentes`);
for (let i = 0; i < 300; i++) spawnErrante(world.zombies, 2 + ((i * 7) % 60) + 0.5, 2 + ((i * 13) % 60) + 0.5);
for (let c = 0; c < 8; c++) spawnErrante(world.zombies, 4.5, 4 + c * 7 + 0.5);
const night = Math.floor(content.config.ticksPerDay * 0.95);

test('traps', async ({ bench }) => {
  await bench('evaluateTraps (50 componentes, 300 errantes, de noche)', () => {
    world.tick = night;
    world.traps.armed.fill(1);
    world.traps.charge.fill(1000);
    ctx.events.length = 0;
    updateTraps(world, ctx);
  }).run();
});
