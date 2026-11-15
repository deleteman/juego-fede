// Presupuesto en docs/PERF-BUDGETS.md (fila "updateFields"); lo compara `pnpm bench:check`.
// Peor caso: rejillas de 64×64 celdas (mapa de 256×256 tiles) con olor y esporas en todas,
// viento en diagonal (las cuatro muestras de la interpolación) y la tabla de sonidos llena.
// La luz no entra: solo se recalcula al cambiar las fuentes o la noche, no cada tick.
import { test } from 'vitest';
import { contentWithWalls } from '../../tests/builders';
import { createCtx } from '../tick';
import { createFields, emitSound } from '../world/fields';
import { createWorld } from '../world/world';
import { updateFields } from './fields';

const content = contentWithWalls(256, 256, []);
const world = createWorld(7, content);
const ctx = createCtx(world, content);
const f = world.fields;
Object.assign(f, createFields(content));
world.weather.windDir = 3;
world.player.x = 128;
world.player.y = 128;

function refill(): void {
  for (let i = 0; i < f.smell.length; i++) {
    f.smell[i] = 1 + (i % 7);
    f.spores[i] = 1 + (i % 5);
  }
  for (let i = f.soundCount; i < f.soundLevel.length; i++) {
    emitSound(f, content.fields.sound, i, i, 1, i);
  }
}
refill();
updateFields(world, ctx); // primera pasada: crea el scratch y calcula la luz

test('fields', async ({ bench }) => {
  await bench('updateFields (olor + esporas 64×64, 64 sonidos)', () => {
    updateFields(world, ctx);
    if (f.soundCount < f.soundLevel.length) refill(); // que no se vacíen y siga el camino caro
  }).run();
});
