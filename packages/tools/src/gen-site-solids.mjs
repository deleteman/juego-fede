// Genera `solids` de cada solar (data/sites/<id>.json) desde sus piezas de render.json: por etapa, las casillas
// donde se alza algo a la altura del jugador (muro, muñón, roca, tronco tirado, mueble) y por tanto chocan.
// Uso: pnpm sites:solids. Una pieza wall/inner no `flat` ocupa, en su fila de alzado (como riseRow en
// game/render/house-layout.ts: castFrom, o su propia fila, nunca por encima de ella), las casillas cuyo centro
// cubre (con medio tile de fila, la de los pies). La puerta del solar nunca es sólida: por ahí se entra en todas las etapas.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../content/data');
const render = JSON.parse(readFileSync(join(dataDir, 'config/render.json'), 'utf8'));

/** Columna (entera) cuyo centro cae dentro de [v, v + 1); con medio tile, la de la izquierda. */
const tileOf = (v) => Math.ceil(v - 0.5);
/** Fila de los pies: con medio tile, la de abajo (la pieza toca el suelo en su borde inferior). */
const footOf = (v) => Math.floor(v + 0.5);

for (const [id, stages] of Object.entries(render.sites)) {
  const path = join(dataDir, `sites/${id}.json`);
  const site = JSON.parse(readFileSync(path, 'utf8'));
  const [ox, oy] = site.origin;
  const door = `${site.door[0]},${site.door[1]}`;
  site.solids = stages.map((pieces) => {
    const cells = new Set();
    for (const p of pieces) {
      if ((p.layer !== 'wall' && p.layer !== 'inner') || p.flat === true) continue;
      for (let r = 0; r < (p.h ?? 1); r++) {
        const row = footOf(Math.max(p.castFrom ?? p.dy + r, p.dy + r)) + oy;
        for (let c = 0; c < (p.w ?? 1); c++) cells.add(`${tileOf(p.dx + c) + ox},${row}`);
      }
    }
    cells.delete(door);
    return [...cells].map((k) => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  });
  writeFileSync(path, `${JSON.stringify(site, null, 2)}\n`);
  execFileSync('pnpm', ['exec', 'prettier', '--write', path], { stdio: 'ignore' });
  console.log(`${id}: ${site.solids.map((s) => s.length).join(' / ')} casillas sólidas por etapa`);
}
