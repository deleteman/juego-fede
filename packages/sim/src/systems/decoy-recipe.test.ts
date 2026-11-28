// La receta del foco señuelo del GDD montada solo con comandos: una fotocélula enciende un foco lejos de la granja, y
// allí un cable trampa abre un foso y suelta cal. Ningún código sabe de esta receta: es un grafo como cualquier otro.
import { CONTENT } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import { C, kindOf, of, place, power, rig, wire, type Rig } from '../../tests/traps-rig';
import { SYSTEMS, tick } from '../tick';
import { contentWithWalls } from '../../tests/builders';
import { ZOMBIE_EVENTS } from './zombies';
import { TRAP_EVENTS } from './traps';
import { TRAP_HIT } from './trap-actuators';
import { spawnErrante } from './zombies-sense';

/** Días y baterías de content: la noche dura lo bastante para que el errante cruce el mapa con el foco encendido. */
const LONG = contentWithWalls(24, 24, [], {
  components: CONTENT.components,
  config: { ...C.config, ticksPerDay: 3600 },
});

/** Fotocélula en (5, 3) → foco en (16, 3); cable trampa de (14, 10) a (18, 10) → foso en (16, 8) y aspersor en (18, 7). */
function decoy(): Rig {
  const r = rig(0, LONG); // medianoche
  const cell = place(r, 'photocell', 5, 3);
  const spot = place(r, 'spotlight', 16, 3);
  const pit = place(r, 'pit', 16, 8);
  const lime = place(r, 'lime-sprayer', 18, 7);
  const trip = place(r, 'tripwire', 14, 10, 18, 10); // el último: el banco deja al jugador bajo cada pieza
  power(r, cell, 5, 5);
  power(r, spot, 15, 1);
  power(r, lime, 19, 6);
  wire(r, cell, spot);
  wire(r, trip, pit);
  wire(r, trip, lime);
  r.world.zombies.seeded = 1;
  spawnErrante(r.world.zombies, 16.5, 21.5);
  return r;
}

describe('decoy-recipe', () => {
  it('el foco atrae de noche al errante, que cruza el cable, cae al foso y la cal lo cubre; la Crónica lo encadena', () => {
    const r = decoy();
    for (let k = 0; k < 600 && r.world.zombies.agents.count > 0; k++) {
      tick(r.world, r.ctx, SYSTEMS);
      r.events.push(...r.ctx.events);
    }
    const spotFired = of(r, TRAP_EVENTS.fired).find((e) => e.actors[0] === kindOf('spotlight'));
    const lured = of(r, ZOMBIE_EVENTS.lured).find((e) => e.actors[1] === 1 + kindOf('spotlight'));
    expect(lured?.cause).toBe(spotFired?.id);
    const sensed = of(r, TRAP_EVENTS.sensed).find((e) => e.actors[0] === kindOf('tripwire'));
    const pitFired = of(r, TRAP_EVENTS.fired).find((e) => e.actors[0] === kindOf('pit'));
    const limeFired = of(r, TRAP_EVENTS.fired).find((e) => e.actors[0] === kindOf('lime-sprayer'));
    expect(pitFired?.cause).toBe(sensed?.id);
    expect(limeFired?.cause).toBe(sensed?.id);
    const [hit] = of(r, TRAP_HIT);
    expect(hit?.cause).toBe(pitFired?.id);
    expect(r.world.zombies.agents.count).toBe(0);
    expect(r.world.mycelium.lime[7 * 24 + 18]).toBeGreaterThan(0); // la casilla del aspersor queda encalada
  });
});
