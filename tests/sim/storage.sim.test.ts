// Hecho de la 1.3: una cosecha de verano mal guardada se pierde antes del invierno, y la Crónica lo cuenta.
import { describe, expect, it } from 'vitest';
import { CONTENT, createTranslator } from '../../packages/content/src/index';
import {
  applyCommand,
  createCtx,
  createWorld,
  FARM_EVENTS,
  STORAGE_EVENTS,
  tick,
  ticksPerHour,
  type Command,
  type SimEvent,
  type World,
} from '../../packages/sim/src/index';
import { createDescriber, formatChronicle } from '../../packages/tools/src/chronicle-format';

const { ticksPerDay: TPD, daysPerSeason: DPS } = CONTENT.config;
const HOUR = ticksPerHour(TPD);
const SUMMER = 1 * DPS * TPD;
const WINTER = 3 * DPS * TPD;
const silo = CONTENT.stores['silo'];
const SILO = silo?.role === 'placed' ? silo.position : [0, 0];

/** Tile labrable, al sol y a la vez al alcance del silo (para guardar sin moverse). */
function plotNearSilo(): { x: number; y: number } {
  const { width, height, shade, blocked, soil } = CONTENT.terrain;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const tillable = CONTENT.soils[CONTENT.soilOrder[soil[i] ?? 0] ?? '']?.tillable === true;
      const near = Math.hypot(x - (SILO[0] ?? 0), y - (SILO[1] ?? 0)) <= CONTENT.farm.reach;
      if (tillable && near && blocked[i] === 0 && (shade[i] ?? 1) === 0 && (x !== SILO[0] || y !== SILO[1])) {
        return { x, y };
      }
    }
  }
  throw new Error('no hay parcela junto al silo');
}

/** Siembra girasol al empezar el verano, lo cuida, lo cosecha y (si `toSilo`) lo guarda en el silo. Corre hasta el invierno. */
function summerHarvest(toSilo: boolean): { world: World; events: SimEvent[] } {
  const plot = plotNearSilo();
  const i = plot.y * CONTENT.terrain.width + plot.x;
  const world = createWorld(7, CONTENT);
  world.tick = SUMMER;
  world.player.x = plot.x;
  world.player.y = plot.y;
  const ctx = createCtx(world, CONTENT);
  const events: SimEvent[] = [];
  const [lo, hi] = CONTENT.farm.waterBands[CONTENT.crops['sunflower']?.water ?? 'low'];
  const queue: Command[] = [
    { type: 'till', ...plot, tool: 'shovel' },
    { type: 'plant', ...plot, crop: 'sunflower', tool: 'hands' },
  ];
  let harvested = false;
  while (world.tick < WINTER) {
    const next = queue.shift();
    if (next !== undefined) applyCommand(world, next);
    else if (!harvested && (world.farm.growth[i] ?? 0) >= 1) {
      applyCommand(world, { type: 'harvest', ...plot, tool: 'hands' });
      harvested = true;
      if (toSilo)
        queue.push({
          type: 'move',
          from: 'backpack',
          to: 'silo',
          item: 'sunflower',
          qty: CONTENT.crops['sunflower']?.yield ?? 0,
          x: -1,
          y: -1,
        });
    } else if (!harvested && world.tick % HOUR === 0 && (world.farm.moisture[i] ?? 0) < lo + (hi - lo) * 0.2) {
      applyCommand(world, { type: 'water', ...plot, tool: 'hands' });
    }
    tick(world, ctx);
    events.push(...ctx.events);
  }
  return { world, events };
}

const describeEs = createDescriber(createTranslator(CONTENT, 'es'), CONTENT);

describe('caducidad de una cosecha de verano', () => {
  it('se pudre en la mochila antes del invierno y la Crónica dice por qué', () => {
    const { events } = summerHarvest(false);
    const harvest = events.find((e) => e.type === FARM_EVENTS.harvested);
    const spoiled = events.find((e) => e.type === STORAGE_EVENTS.spoiled);
    expect(harvest).toBeDefined();
    expect(spoiled?.cause).toBe(harvest?.id);
    expect(spoiled?.tick).toBeLessThan(WINTER);
    const lines = formatChronicle(events, TPD, describeEs);
    const line = lines.find((l) => l.includes('Se pudren'));
    if (process.env['SHOW_CHRONICLE'] === '1')
      console.log(lines.filter((l) => /Siembras|Cosechas|Guardas|pudren|Empieza el|Empieza la/.test(l)).join('\n'));
    expect(line).toMatch(/Se pudren \d+ de pipas de girasol en la mochila\. ← #\d+ Cosechas \d+ de girasol\./);
  });

  it('llega entera al invierno cuando se guarda en el silo', () => {
    const { world, events } = summerHarvest(true);
    expect(events.filter((e) => e.type === STORAGE_EVENTS.moved)).toHaveLength(1);
    expect(events.filter((e) => e.type === STORAGE_EVENTS.spoiled)).toEqual([]);
    const s = world.storage;
    expect(s.count).toBe(1);
    expect(s.storeIds[(s.store[0] ?? 0) - 1]).toBe('silo');
  });
});
