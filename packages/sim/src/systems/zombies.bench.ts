// Presupuesto en docs/PERF-BUDGETS.md (fila "updateZombies"); lo compara `pnpm bench:check`.
// Peor caso razonable: 300 errantes en el mapa de 64×64 tiles, de día (todos miran al jugador),
// 8 sonidos vivos que se reemiten (todos oyen y sacan línea de visión) y olor en todo el mapa.
import { test } from 'vitest';
import { contentWithWalls, worldWith } from '../../tests/builders';
import { createCtx } from '../tick';
import { createFields, emitSound } from '../world/fields';
import { updateZombies } from './zombies';

const content = contentWithWalls(64, 64, [
  [20, 20],
  [40, 40],
  [20, 40],
]);
const spots: [number, number][] = [];
for (let i = 0; i < 300; i++) spots.push([(i * 37) % 64, (i * 53) % 64]);
const world = worldWith({ seed: 7, tick: 50, player: { x: 32, y: 32 }, zombies: spots });
Object.assign(world.fields, createFields(content));
const ctx = createCtx(world, content);
const f = world.fields;
for (let i = 0; i < f.smell.length; i++) f.smell[i] = 1 + (i % 3);

const PULSES = 8;
function refill(): void {
  while (f.soundCount < PULSES) emitSound(f, content.fields.sound, 8 * f.soundCount, 32, 2, 0);
  for (let i = 0; i < f.soundCount; i++) f.soundAge[i] = 10;
}
refill();
updateZombies(world, ctx); // primera pasada: crea el scratch

test('zombies', async ({ bench }) => {
  await bench('updateZombies (300 errantes, 8 sonidos)', () => {
    refill();
    updateZombies(world, ctx);
  }).run();
});
