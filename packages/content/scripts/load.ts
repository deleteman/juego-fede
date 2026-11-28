// Lee y valida todo data/: lo usan content:check y content:build.
import {
  componentSchema,
  configSchema,
  corpsesSchema,
  cropSchema,
  trapsSchema,
  farmSchema,
  fieldsSchema,
  HANDS,
  i18nSchema,
  itemSchema,
  mapSchema,
  myceliumSchema,
  fireSchema,
  combatSchema,
  bodySchema,
  weaponSchema,
  recipeSchema,
  renderSchema,
  SEASONS,
  soilSchema,
  stationSchema,
  siteSchema,
  storageSchema,
  structureSchema,
  storeSchema,
  vendorSchema,
  weatherSchema,
  zombiesSchema,
  type Bundle,
  type Season,
  type WeatherSeason,
} from '../schemas/index.ts';
import { loadTexts } from './load-text.ts';
import { createReader } from './reader.ts';
import { checkRecipes } from './recipes.ts';
import { checkSites } from './sites.ts';
import { checkFrames } from './render.ts';
import { checkStorage } from './storage.ts';
import { checkStructures } from './structures.ts';
import { compileTerrain, treeOrder } from './terrain.ts';

export type Issue = { file: string; path: string; message: string };
export type LoadResult =
  { ok: true; bundle: Bundle; files: string[] } | { ok: false; issues: Issue[]; files: string[] };

/** Mapa de la región activa; cuando haya más regiones, una entrada por región. */
const MAP_FILE = 'data/maps/farm.json';

function isComplete(w: Partial<Record<Season, WeatherSeason>>): w is Record<Season, WeatherSeason> {
  return SEASONS.every((s) => w[s] !== undefined);
}

export function loadContent(root: string): LoadResult {
  const issues: Issue[] = [];
  const files: string[] = [];
  const read = createReader(root, issues, files);

  const crops = read.entities(cropSchema, 'data/crops');
  const soils = read.entities(soilSchema, 'data/soil');
  const items = read.entities(itemSchema, 'data/items');
  const stores = read.entities(storeSchema, 'data/stores');
  const stations = read.entities(stationSchema, 'data/stations');
  const recipes = read.entities(recipeSchema, 'data/recipes');
  const vendors = read.entities(vendorSchema, 'data/vendors');
  const structures = read.entities(structureSchema, 'data/structures');
  const sites = read.entities(siteSchema, 'data/sites');
  const weapons = read.entities(weaponSchema, 'data/weapons');
  const components = read.entities(componentSchema, 'data/components');
  const traps = read.single(trapsSchema, 'data/config/traps.json');
  const corpses = read.single(corpsesSchema, 'data/config/corpses.json');
  const weather: Partial<Record<Season, WeatherSeason>> = read.entities(weatherSchema, 'data/weather');
  for (const season of SEASONS) {
    if (weather[season] === undefined) {
      issues.push({ file: `data/weather/${season}.json`, path: '', message: 'falta el clima de la estación' });
    }
  }

  const config = read.single(configSchema, 'data/config/world.json');
  const farm = read.single(farmSchema, 'data/config/farm.json');
  const storage = read.single(storageSchema, 'data/config/storage.json');
  const fields = read.single(fieldsSchema, 'data/config/fields.json');
  const zombies = read.single(zombiesSchema, 'data/config/zombies.json');
  const mycelium = read.single(myceliumSchema, 'data/config/mycelium.json');
  const fire = read.single(fireSchema, 'data/config/fire.json');
  const combat = read.single(combatSchema, 'data/config/combat.json');
  const body = read.single(bodySchema, 'data/config/body.json');
  const render = read.single(renderSchema, 'data/config/render.json');
  const i18n = read.single(i18nSchema, 'data/config/i18n.json');
  const map = read.single(mapSchema, MAP_FILE);
  const text = loadTexts(read, root, i18n, issues);

  const cropOrder = Object.keys(crops).sort();
  const soilOrder = Object.keys(soils).sort();
  // 255 queda para el nodo de micelio en el snapshot (NODE_CROP).
  if (cropOrder.length > 254) issues.push({ file: 'data/crops/', path: '', message: 'más de 254 cultivos' });
  const terrain = map !== null && farm !== null ? compileTerrain(map, soils, soilOrder, farm, structures) : null;
  if (terrain !== null && !terrain.ok) issues.push({ file: MAP_FILE, path: '', message: terrain.message });

  issues.push(...checkStorage(crops, items, stores, map));
  issues.push(...checkRecipes(recipes, stations, items, map));
  issues.push(...checkStructures(structures, render, map));
  issues.push(...checkSites(sites, items, map, terrain?.ok === true ? terrain.terrain : null));
  if (fire !== null && !(fire.item in items)) {
    issues.push({ file: 'data/config/fire.json', path: 'item', message: 'objeto que no existe' });
  }
  for (const s of Object.values(structures)) {
    if (s.fell !== undefined && !(s.fell.item in items)) {
      issues.push({ file: `data/structures/${s.id}.json`, path: 'fell.item', message: 'objeto que no existe' });
    }
  }
  for (const c of Object.values(components)) {
    c.cost.forEach((a, k) => {
      if (!(a.item in items)) {
        issues.push({ file: `data/components/${c.id}.json`, path: `cost.${k}.item`, message: 'objeto que no existe' });
      }
    });
  }
  if (mycelium !== null && !(mycelium.lime.item in items)) {
    issues.push({ file: 'data/config/mycelium.json', path: 'lime.item', message: 'objeto que no existe' });
  }
  if (combat !== null) {
    combat.kit.forEach((id, k) => {
      if (!(id in weapons))
        issues.push({ file: 'data/config/combat.json', path: `kit.${k}`, message: 'arma que no existe' });
    });
  }
  for (const id of Object.keys(farm?.tools ?? {})) {
    if (id !== HANDS && !(id in weapons))
      issues.push({ file: 'data/config/farm.json', path: `tools.${id}`, message: 'herramienta que no existe' });
  }
  const weaponOrder = Object.keys(weapons).sort();
  if (weaponOrder.length > 255) issues.push({ file: 'data/weapons/', path: '', message: 'más de 255 armas' });
  for (const v of Object.values(vendors)) {
    for (const id of Object.keys(v.sells)) {
      if (!(id in items))
        issues.push({ file: `data/vendors/${v.id}.json`, path: `sells.${id}`, message: 'objeto que no existe' });
    }
  }
  if (render !== null) {
    for (const id of [HANDS, ...(combat?.kit ?? [])]) {
      if (!(id in render.weaponIcons))
        issues.push({ file: 'data/config/render.json', path: `weaponIcons.${id}`, message: 'arma del kit sin icono' });
    }
    for (const [id, arc] of Object.entries(render.weaponArcs)) {
      const w = weapons[id];
      if (w === undefined || w.delivery !== 'melee')
        issues.push({
          file: 'data/config/render.json',
          path: `weaponArcs.${id}`,
          message: `"${arc}" en un arma que no existe o no es cuerpo a cuerpo`,
        });
    }
    for (const id of Object.keys(items)) {
      if (!(id in render.items))
        issues.push({ file: 'data/config/render.json', path: `items.${id}`, message: 'objeto sin sprite' });
    }
    const placed = [
      ...Object.values(stores)
        .filter((s) => s.role === 'placed')
        .map((s) => s.id),
      ...Object.keys(stations),
      ...Object.keys(vendors),
    ];
    for (const id of placed) {
      if (!(id in render.places))
        issues.push({ file: 'data/config/render.json', path: `places.${id}`, message: 'sin sprite' });
    }
    for (const id of Object.keys(crops)) {
      if (!(id in render.crops)) {
        issues.push({ file: 'data/config/render.json', path: `crops.${id}`, message: 'cultivo sin sprites' });
      }
    }
    for (const s of Object.values(sites)) {
      const stages = render.sites[s.id];
      if (stages?.length !== s.stages.length + 1) {
        issues.push({
          file: 'data/config/render.json',
          path: `sites.${s.id}`,
          message: `hacen falta ${s.stages.length + 1} listas de piezas (ruina y una por etapa)`,
        });
      }
    }
    issues.push(...checkFrames(render));
  }

  const reference = i18n === null ? undefined : text[i18n.defaultLocale];
  const named = [
    ...Object.values(crops).map((c) => ({ file: `data/crops/${c.id}.json`, key: c.nameKey })),
    ...Object.values(soils).map((s) => ({ file: `data/soil/${s.id}.json`, key: s.nameKey })),
    ...Object.values(items).map((i) => ({ file: `data/items/${i.id}.json`, key: i.nameKey })),
    ...Object.values(stores).map((s) => ({ file: `data/stores/${s.id}.json`, key: s.nameKey })),
    ...Object.values(stations).map((s) => ({ file: `data/stations/${s.id}.json`, key: s.nameKey })),
    ...Object.values(recipes).map((r) => ({ file: `data/recipes/${r.id}.json`, key: r.nameKey })),
    ...Object.values(vendors).map((v) => ({ file: `data/vendors/${v.id}.json`, key: v.nameKey })),
    ...Object.values(weapons).map((w) => ({ file: `data/weapons/${w.id}.json`, key: w.nameKey })),
    ...Object.values(sites).map((s) => ({ file: `data/sites/${s.id}.json`, key: s.nameKey })),
    ...Object.values(components).map((c) => ({ file: `data/components/${c.id}.json`, key: c.nameKey })),
  ];
  const componentOrder = Object.keys(components).sort();
  if (componentOrder.length > 255) {
    issues.push({ file: 'data/components/', path: '', message: 'más de 255 componentes' });
  }
  for (const { file, key } of named) {
    if (reference !== undefined && !(key in reference)) {
      issues.push({ file, path: 'nameKey', message: `no existe el texto "${key}"` });
    }
  }

  if (issues.length > 0 || config === null || farm === null || storage === null || render === null || i18n === null) {
    return { ok: false, issues, files };
  }
  if (fields === null || zombies === null || mycelium === null || fire === null || combat === null || body === null) {
    return { ok: false, issues, files };
  }
  if (traps === null || corpses === null) {
    return { ok: false, issues, files };
  }
  if (!isComplete(weather)) {
    return { ok: false, issues, files };
  }
  if (terrain === null || !terrain.ok) return { ok: false, issues, files };
  return {
    ok: true,
    bundle: {
      config,
      i18n,
      crops,
      cropOrder,
      soils,
      soilOrder,
      farm,
      terrain: terrain.terrain,
      items,
      stores,
      storage,
      fields,
      zombies,
      mycelium,
      fire,
      combat,
      body,
      weapons,
      weaponOrder,
      stations,
      recipes,
      vendors,
      structures,
      treeOrder: treeOrder(structures),
      sites,
      siteOrder: Object.keys(sites).sort(),
      components,
      componentOrder,
      traps,
      corpses,
      render,
      weather,
      text,
    },
    files,
  };
}

export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((i) => `  ${i.file}${i.path === '' ? '' : ` › ${i.path}`}: ${i.message}`).join('\n');
}
