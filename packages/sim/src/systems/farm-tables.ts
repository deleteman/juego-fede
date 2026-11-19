// Tablas derivadas del contenido para la granja: se calculan una vez por bundle (no por tick).
import { SEASONS, type Content } from '@barbecho/content';
import { ticksPerHour } from '../core/calendar';

export type CropParams = {
  /** Índice en content.cropOrder: lo que llevan los eventos (que no se guardan). */
  readonly order: number;
  readonly bandLo: number;
  readonly bandHi: number;
  readonly shadeMax: number;
  /** Bit i = se puede sembrar y crece en SEASONS[i]. */
  readonly seasonMask: number;
  /** Crecimiento por hora con luz y agua dentro de banda: growthDays días de luz completos. */
  readonly growthPerHour: number;
  /** Frescura que pierde por hora un cultivo listo en la planta, con el calor de la primavera (farm.ripeHeat = 1). */
  readonly ripeLossPerHour: number;
  readonly yield: number;
  /** Objeto que da la cosecha. */
  readonly item: string;
};

export type FarmTables = {
  readonly baseMoisture: Float32Array;
  readonly drainage: Float32Array;
  /** Tillable del terreno del mapa; con un árbol talado mira `soilTillable` (ver `tillableAt`). */
  readonly tillable: Uint8Array;
  /** 1 = el suelo se labra, haya o no estructura encima. */
  readonly soilTillable: Uint8Array;
  /** 1 − sombra · shadeEvaporation: cuánto evapora cada tile respecto a pleno sol. */
  readonly evapFactor: Float32Array;
  /** terrain.shade en un typed array: leer doubles del array congelado del bundle los encaja (alloc-check). */
  readonly shade: Float32Array;
  /** 1 = a la vista: ni base de una estructura (blocked) ni bajo su parte alta (covered). */
  readonly open: Uint8Array;
  /** Lluvia que recibe el tile por unidad que cae: farm.puddle.runoff en una hondonada, 1 fuera. */
  readonly rainFactor: Float32Array;
  /** Índice del suelo en content.soilOrder. */
  readonly soil: Uint8Array;
  readonly crops: ReadonlyMap<string, CropParams>;
};

const cache = new WeakMap<Content, FarmTables>();

/** Se labra `i`: lo dice el mapa o, si ahí había un árbol talado (`cleared`), el suelo. */
export function tillableAt(t: FarmTables, cleared: ArrayLike<number>, i: number): boolean {
  return t.tillable[i] === 1 || (cleared[i] === 1 && t.soilTillable[i] === 1);
}

/** A la vista: ni base ni bajo la parte alta de una estructura, o despejado al talar. */
export function openAt(t: FarmTables, cleared: ArrayLike<number>, i: number): boolean {
  return t.open[i] === 1 || cleared[i] === 1;
}

export function farmTables(content: Content): FarmTables {
  const hit = cache.get(content);
  if (hit !== undefined) return hit;
  const { terrain, farm, config } = content;
  const n = terrain.width * terrain.height;
  const baseMoisture = new Float32Array(n);
  const drainage = new Float32Array(n);
  const tillable = new Uint8Array(n);
  const soilTillable = new Uint8Array(n);
  const evapFactor = new Float32Array(n);
  const shade = new Float32Array(n);
  const open = new Uint8Array(n);
  const soilIdx = new Uint8Array(n);
  const rainFactor = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    rainFactor[i] = terrain.hollow[i] === 1 ? farm.puddle.runoff : 1;
    soilIdx[i] = terrain.soil[i] ?? 0;
    const soil = content.soils[content.soilOrder[terrain.soil[i] ?? 0] ?? ''];
    baseMoisture[i] = soil?.baseMoisture ?? 0;
    drainage[i] = soil?.drainage ?? 0;
    soilTillable[i] = soil?.tillable === true ? 1 : 0;
    tillable[i] = soil?.tillable === true && terrain.blocked[i] !== 1 && terrain.covered[i] !== 1 ? 1 : 0;
    evapFactor[i] = 1 - (terrain.shade[i] ?? 0) * farm.shadeEvaporation;
    shade[i] = terrain.shade[i] ?? 0;
    open[i] = terrain.blocked[i] !== 1 && terrain.covered[i] !== 1 ? 1 : 0;
  }
  // Dentro de la huella de un solar no se labra (ADR 0004): ahí va la casa, en ruina o en pie.
  for (const d of Object.values(content.sites)) {
    for (let y = d.origin[1]; y < Math.min(terrain.height, d.origin[1] + d.size[1]); y++) {
      for (let x = d.origin[0]; x < Math.min(terrain.width, d.origin[0] + d.size[0]); x++)
        tillable[y * terrain.width + x] = 0;
    }
  }
  const daylight = config.duskHour - config.dawnHour;
  const hoursPerDay = config.ticksPerDay / ticksPerHour(config.ticksPerDay);
  const crops = new Map<string, CropParams>();
  for (const [order, id] of content.cropOrder.entries()) {
    const c = content.crops[id];
    if (c === undefined) continue;
    const [bandLo, bandHi] = farm.waterBands[c.water];
    let seasonMask = 0;
    for (const s of c.seasons) seasonMask |= 1 << SEASONS.indexOf(s);
    crops.set(id, {
      order,
      bandLo,
      bandHi,
      shadeMax: farm.shadeTolerance[c.sun],
      seasonMask,
      growthPerHour: 1 / (c.growthDays * daylight),
      ripeLossPerHour: 1 / (c.ripeDays * hoursPerDay),
      yield: c.yield,
      item: c.item,
    });
  }
  const tables = {
    baseMoisture,
    drainage,
    tillable,
    soilTillable,
    evapFactor,
    shade,
    open,
    rainFactor,
    soil: soilIdx,
    crops,
  };
  cache.set(content, tables);
  return tables;
}
