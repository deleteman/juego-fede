// Genera un mapa placeholder en formato Tiled JSON con el tileset Kenney 1-Bit (CC0).
// Uso: pnpm map:gen [-- --seed 7 --size 64]. Sustituible por un mapa hecho en Tiled sin tocar código.
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i]?.startsWith('--')) args[argv[i].slice(2)] = argv[i + 1];
}
const seed = Number(args.seed ?? 7);
const size = Number(args.size ?? 64);
// El mapa es contenido: content:build saca de él la rejilla de terreno y el juego lo carga con ?url.
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../content/data/maps/farm.json');

// Índices (0-based) en Tilesheet/colored-transparent_packed.png: 49×22 tiles de 16 px, sin separación.
const TILES = {
  dirt: [1, 2, 3], // motas marrones
  grass: [5, 6, 7], // matas verdes
  trees: [49, 50, 51, 52, 53, 54],
};
const SHEET = { columns: 49, rows: 22, tile: 16 };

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

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const r = rand();
    if (r < 0.08) ground[i] = gid(pick(TILES.grass));
    else if (r < 0.12) ground[i] = gid(pick(TILES.dirt));
    // Claro alrededor del origen, donde aparece el jugador.
    const nearSpawn = x < 6 && y < 6;
    if (!nearSpawn && rand() < 0.06) {
      objects[i] = gid(pick(TILES.trees));
      trees++;
    }
  }
}

const layer = (id, name, data) => ({
  id,
  name,
  type: 'tilelayer',
  width: size,
  height: size,
  x: 0,
  y: 0,
  opacity: 1,
  visible: true,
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
  nextlayerid: 4,
  nextobjectid: 1,
  layers: [layer(1, 'ground', ground), layer(2, 'objects', objects), layer(3, 'occlusion', occlusion)],
  tilesets: [
    {
      firstgid: 1,
      name: 'kenney-1bit',
      image: '../assets/kenney-1bit/tiles.png',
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
console.log(`map:gen seed=${seed} size=${size}x${size} árboles=${trees} → ${out}`);
