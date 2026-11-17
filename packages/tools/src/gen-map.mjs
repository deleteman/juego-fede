// Genera un mapa placeholder en formato Tiled JSON con el tileset Kenney Tiny Town (CC0).
// Uso: pnpm map:gen [-- --seed 7 --size 64]. Sustituible por un mapa hecho en Tiled sin tocar código.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i]?.startsWith('--')) args[argv[i].slice(2)] = argv[i + 1];
}
const seed = Number(args.seed ?? 7);
const size = Number(args.size ?? 64);
// El mapa es contenido: content:build saca de él la rejilla de terreno y el juego lo carga con ?url.
const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../content/data');
const out = join(dataDir, 'maps/farm.json');

// Estructuras de varios tiles (árboles, casas): data/structures/<id>.json. content:check valida el resultado.
const STRUCTURES = Object.fromEntries(
  readdirSync(join(dataDir, 'structures'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(dataDir, 'structures', f), 'utf8')))
    .map((s) => [s.id, s]),
);

// Índices (0-based) en tiny-town/tiles.png (tilemap_packed): 12×11 tiles de 16 px, sin separación.
// Deben coincidir con data/soil/*.json (suelos).
const TILES = {
  grass: [0, 0, 0, 0, 0, 0, 0, 1, 1, 2], // hierba lisa, con matas y alguna flor
  // Parche de tierra suelta de 2×2: esquinas exteriores [arriba-izq, arriba-der, abajo-izq, abajo-der].
  dirt: [12, 14, 36, 38],
  gravel: [43], // grava (no se labra)
};
// Árboles por id de estructura, repetidos según frecuencia: sobre todo altos y verdes.
const TREES = [
  'tree-green',
  'tree-green',
  'tree-green',
  'tree-autumn',
  'tree-small-green',
  'tree-small-autumn',
  'bush',
];
// Si un árbol alto no cabe (borde, otro árbol encima), va uno de un tile.
const FALLBACK = ['tree-small-green', 'tree-small-autumn', 'bush'];
const SHEET = { name: 'tiny-town', columns: 12, rows: 11, tile: 16 };

// mulberry32: determinista para que el mapa no cambie entre ejecuciones.
let state = seed >>> 0;
function rand() {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (list) => list[Math.floor(rand() * list.length)];
const gid = (index) => index + 1; // firstgid = 1; 0 = sin tile

const ground = new Array(size * size).fill(0);
const objects = new Array(size * size).fill(0);
const occlusion = new Array(size * size).fill(0);
let trees = 0;
// Claro alrededor del origen, donde aparece el jugador.
const nearSpawn = (x, y) => x < 6 && y < 6;

/** ¿Cabe la estructura con su esquina inferior izquierda en (x, y), sin pisar nada ni salirse? */
function fits(s, x, y) {
  const top = y - s.tiles.length + 1;
  for (let dy = 0; dy < s.tiles.length; dy++) {
    for (let dx = 0; dx < s.tiles[dy].length; dx++) {
      const tx = x + dx;
      const ty = top + dy;
      if (tx >= size || ty < 0 || nearSpawn(tx, ty)) return false;
      const i = ty * size + tx;
      if (objects[i] !== 0 || occlusion[i] !== 0) return false;
    }
  }
  return true;
}

/** Estampa la estructura: filas `over` de arriba en occlusion (sobre el jugador), el resto en objects. */
function stamp(s, x, y) {
  const top = y - s.tiles.length + 1;
  s.tiles.forEach((row, dy) =>
    row.forEach((t, dx) => {
      if (t < 0) return;
      const i = (top + dy) * size + x + dx;
      if (dy < s.over) occlusion[i] = gid(t);
      else objects[i] = gid(t);
    }),
  );
}

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const r = rand();
    ground[i] = gid(pick(TILES.grass));
    // La tierra va en parches de 2×2 en una pasada aparte; aquí se sigue tirando el dado para no mover los árboles.
    if (r < 0.04) pick(TILES.dirt);
    else if (r < 0.05) ground[i] = gid(pick(TILES.gravel));
    if (rand() >= 0.06) continue;
    const s = [STRUCTURES[pick(TREES)], STRUCTURES[pick(FALLBACK)]].find((c) => fits(c, x, y));
    if (s === undefined) continue;
    stamp(s, x, y);
    trees++;
  }
}

// Parches de tierra: 2×2 sobre hierba, con su propio dado (cambiar la densidad no mueve árboles ni grava).
const PATCH_CHANCE = 0.012;
let patchState = (seed ^ 0x9e3779b9) >>> 0;
function patchRand() {
  patchState = (patchState + 0x6d2b79f5) >>> 0;
  let t = patchState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const isGrass = (i) => TILES.grass.includes(ground[i] - 1);
let patches = 0;
for (let y = 0; y < size - 1; y++) {
  for (let x = 0; x < size - 1; x++) {
    if (patchRand() >= PATCH_CHANCE) continue;
    const cells = [y * size + x, y * size + x + 1, (y + 1) * size + x, (y + 1) * size + x + 1];
    if (!cells.every(isGrass)) continue;
    cells.forEach((i, k) => (ground[i] = gid(TILES.dirt[k])));
    patches++;
  }
}

// Hondonadas: manchas de 3×3 recortadas, con su propio dado (no mueven árboles, grava ni parches).
// Capa oculta: cualquier tile marca la casilla. Una junto al claro del inicio, para verla sin buscar.
const HOLLOW_CHANCE = 0.004;
let hollowState = (seed ^ 0x85ebca6b) >>> 0;
function hollowRand() {
  hollowState = (hollowState + 0x6d2b79f5) >>> 0;
  let t = hollowState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const hollow = new Array(size * size).fill(0);
let hollows = 0;
// Nunca a la sombra de un árbol: una hondonada sombría no se seca y cría micelio sin parar (sus esporas
// distraen a los zombies del jugador y se acaban las hordas). Mismo radio que compila la sombra (terrain.ts).
const SHADE_RADIUS = JSON.parse(readFileSync(join(dataDir, 'config/farm.json'), 'utf8')).shadeRadius;
function shaded(x, y) {
  for (let yy = Math.max(0, y - SHADE_RADIUS); yy <= Math.min(size - 1, y + SHADE_RADIUS); yy++) {
    for (let xx = Math.max(0, x - SHADE_RADIUS); xx <= Math.min(size - 1, x + SHADE_RADIUS); xx++) {
      if (objects[yy * size + xx] !== 0) return true;
    }
  }
  return false;
}
function dig(cx, cy) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const corner = dx !== 0 && dy !== 0;
      if (corner && hollowRand() < 0.5) continue; // esquinas a medias: manchas redondeadas
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const i = y * size + x;
      if (!shaded(x, y)) hollow[i] = gid(0);
    }
  }
  hollows++;
}
dig(13, 3); // fuera del huerto de tests/sim/farmer.ts (x 6–9, y 5–7) y en la primera pantalla
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) if (hollowRand() < HOLLOW_CHANCE && !nearSpawn(x, y)) dig(x, y);
}

const layer = (id, name, data, visible = true) => ({
  id,
  name,
  type: 'tilelayer',
  width: size,
  height: size,
  x: 0,
  y: 0,
  opacity: 1,
  visible,
  data,
});

const map = {
  type: 'map',
  version: '1.10',
  tiledversion: '1.11.0',
  orientation: 'orthogonal',
  renderorder: 'right-down',
  infinite: false,
  width: size,
  height: size,
  tilewidth: SHEET.tile,
  tileheight: SHEET.tile,
  nextlayerid: 5,
  nextobjectid: 1,
  layers: [
    layer(1, 'ground', ground),
    layer(2, 'objects', objects),
    layer(3, 'occlusion', occlusion),
    layer(4, 'hollow', hollow, false),
  ],
  tilesets: [
    {
      firstgid: 1,
      name: SHEET.name,
      image: '../../../game/public/assets/tiny-town/tiles.png',
      imagewidth: SHEET.columns * SHEET.tile,
      imageheight: SHEET.rows * SHEET.tile,
      tilewidth: SHEET.tile,
      tileheight: SHEET.tile,
      columns: SHEET.columns,
      tilecount: SHEET.columns * SHEET.rows,
      margin: 0,
      spacing: 0,
    },
  ],
};

writeFileSync(out, JSON.stringify(map) + '\n');
console.log(
  `map:gen seed=${seed} size=${size}x${size} árboles=${trees} parches=${patches} hondonadas=${hollows} → ${out}`,
);
