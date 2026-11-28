import { CONTENT, FARM_VERBS } from '@barbecho/content';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../core/events';
import { FARM_EVENTS, WITHER } from '../systems/farm';
import { REJECT } from '../systems/farm-commands';
import { COMBAT_EVENTS, COMBAT_REJECT } from '../systems/combat';
import { COMMERCE_EVENTS, COMMERCE_REJECT } from '../systems/commerce';
import { PROCESS_EVENTS } from '../systems/processing';
import { REST_EVENTS } from '../systems/rest';
import { PROCESS_REJECT } from '../systems/processing-commands';
import { STORAGE_REJECT } from '../systems/storage-commands';
import { STORAGE_EVENTS } from '../systems/storage-ops';
import { WEATHER_EVENTS } from '../systems/weather';
import { WHISTLE_EVENTS } from '../systems/whistle';
import { ZOMBIE_EVENTS } from '../systems/zombies';
import { FIRE_EVENTS } from '../systems/fire';
import { CLEARED_BY, MYCELIUM_EVENTS, NODE_REASON } from '../systems/mycelium';
import { TOOL_EVENTS, TOOL_REJECT } from '../systems/tool-commands';
import { TRAP_EVENTS } from '../systems/traps';
import { CORPSE_EVENTS } from '../systems/corpses';
import { HIT } from '../systems/damage';
import { TRAP_REJECT } from '../systems/trap-commands';
import { WHO_NONE, WHO_PLAYER } from '../world/traps';
import { FUEL } from '../world/fire';
import { ZKIND } from '../world/zombies';
import { CHRONICLE_TEMPLATES } from './index';

const ev = (type: string, actors: number[] = []): SimEvent => ({ id: 1, tick: 0, type, actors, cause: null });

describe('chronicle', () => {
  it('tiene plantilla para cada evento del clima, la granja, los almacenes, el procesado, los zombies, el micelio, el fuego y el combate', () => {
    for (const type of [
      ...Object.values(WEATHER_EVENTS),
      ...Object.values(FARM_EVENTS),
      ...Object.values(STORAGE_EVENTS),
      ...Object.values(PROCESS_EVENTS),
      ...Object.values(COMMERCE_EVENTS),
      ...Object.values(REST_EVENTS),
      ...Object.values(WHISTLE_EVENTS),
      ...Object.values(ZOMBIE_EVENTS),
      ...Object.values(MYCELIUM_EVENTS),
      ...Object.values(FIRE_EVENTS),
      ...Object.values(TOOL_EVENTS),
      ...Object.values(COMBAT_EVENTS),
    ]) {
      expect(CHRONICLE_TEMPLATES[type]).toBeDefined();
    }
  });

  it('apunta a claves de texto que existen en el idioma de referencia', () => {
    const es = CONTENT.text[CONTENT.i18n.defaultLocale] ?? {};
    const samples = [ev(WEATHER_EVENTS.season, [3]), ev(WEATHER_EVENTS.wind, [6]), ev(WEATHER_EVENTS.dawn, [1])];
    for (const type of Object.values(WEATHER_EVENTS)) samples.push(ev(type));
    for (const type of Object.values(FARM_EVENTS)) samples.push(ev(type, [5, 0, 3]));
    for (const reason of Object.values(WITHER)) samples.push(ev(FARM_EVENTS.withered, [5, 1, reason]));
    samples.push(ev(FARM_EVENTS.tilled, [5, 1]));
    for (const reason of Object.values(REJECT)) samples.push(ev(FARM_EVENTS.rejected, [reason, 5]));
    for (const type of Object.values(STORAGE_EVENTS)) samples.push(ev(type, [0, 2, 1, 0]));
    for (const reason of Object.values(STORAGE_REJECT)) samples.push(ev(STORAGE_EVENTS.rejected, [reason]));
    for (const type of Object.values(PROCESS_EVENTS)) samples.push(ev(type, [0, 0, 0, 2]));
    for (const reason of Object.values(PROCESS_REJECT)) samples.push(ev(PROCESS_EVENTS.rejected, [reason]));
    for (const type of [...Object.values(COMMERCE_EVENTS), ...Object.values(REST_EVENTS)])
      samples.push(ev(type, [0, 2, 6, 0]));
    for (const type of [...Object.values(WHISTLE_EVENTS), ...Object.values(ZOMBIE_EVENTS)]) samples.push(ev(type, [3]));
    for (const reason of Object.values(COMMERCE_REJECT)) samples.push(ev(COMMERCE_EVENTS.rejected, [reason]));
    for (const by of Object.values(CLEARED_BY)) samples.push(ev(MYCELIUM_EVENTS.cleared, [5, by]));
    samples.push(ev(MYCELIUM_EVENTS.limed, [5]));
    for (const kind of Object.values(FUEL)) {
      samples.push(ev(FIRE_EVENTS.ignited, [5, kind]), ev(FIRE_EVENTS.spread, [5, 6, FUEL.grass, kind]));
    }
    samples.push(ev(FIRE_EVENTS.out, [3]), ev(FIRE_EVENTS.cropBurned, [5, 0]));
    for (const reason of Object.values(TOOL_REJECT)) samples.push(ev(TOOL_EVENTS.rejected, [reason]));
    for (let v = 0; v < FARM_VERBS.length; v++) {
      for (let code = -1; code < CONTENT.weaponOrder.length; code++) {
        samples.push(ev(TOOL_EVENTS.rejected, [TOOL_REJECT.wrongTool, v, code]));
      }
    }
    for (const reason of Object.values(COMBAT_REJECT)) samples.push(ev(COMBAT_EVENTS.rejected, [reason]));
    samples.push(ev(COMBAT_EVENTS.rose, [2]));
    for (const type of [COMBAT_EVENTS.stunned, COMBAT_EVENTS.downed, COMBAT_EVENTS.killed]) {
      for (let w = 0; w < CONTENT.weaponOrder.length; w++) {
        for (const kind of Object.values(ZKIND)) samples.push(ev(type, [w, kind, 5]));
      }
    }
    expectKeys(es, samples);
  });

  it('cuenta cada evento del grafo de componentes con claves que existen', () => {
    const es = CONTENT.text[CONTENT.i18n.defaultLocale] ?? {};
    const samples: SimEvent[] = [];
    for (let k = 0; k < CONTENT.componentOrder.length; k++) {
      for (const type of Object.values(TRAP_EVENTS)) {
        if (type === TRAP_EVENTS.sensed || type === TRAP_EVENTS.fired || type === TRAP_EVENTS.rejected) continue;
        if (type === TRAP_EVENTS.hit) continue;
        samples.push(ev(type, [k, 5, 0]));
      }
      const b = CONTENT.components[CONTENT.componentOrder[k] ?? '']?.behavior;
      if (b === 'pressure-plate' || b === 'tripwire') {
        for (const who of [WHO_PLAYER, 1 + ZKIND.errante, 1 + ZKIND.griton])
          samples.push(ev(TRAP_EVENTS.sensed, [k, 5, who]));
      }
      if (b === 'photocell') samples.push(ev(TRAP_EVENTS.sensed, [k, 5, WHO_NONE]));
      if (b === 'pit' || b === 'blade' || b === 'speaker' || b === 'lime-sprayer')
        samples.push(ev(TRAP_EVENTS.fired, [k, 5]));
      for (const kind of Object.values(ZKIND)) {
        if (b === 'blade')
          for (const hit of [HIT.downed, HIT.killed]) samples.push(ev(TRAP_EVENTS.hit, [k, kind, 5, hit]));
        if (b === 'pit') samples.push(ev(TRAP_EVENTS.hit, [k, kind, 5, HIT.killed]));
      }
    }
    for (const reason of Object.values(TRAP_REJECT)) samples.push(ev(TRAP_EVENTS.rejected, [reason]));
    for (const e of samples) expect(CHRONICLE_TEMPLATES[e.type], e.type).toBeDefined();
    expectKeys(es, samples);
  });

  it('cuenta los cadáveres que estorban, el foso lleno y lo que limpian cal y fuego', () => {
    const es = CONTENT.text[CONTENT.i18n.defaultLocale] ?? {};
    const samples = [
      ev(CORPSE_EVENTS.blocked, [5, 4]),
      ev(CORPSE_EVENTS.pitFull, [CONTENT.componentOrder.indexOf('pit'), 5]),
      ...Object.values(CLEARED_BY).map((by) => ev(CORPSE_EVENTS.cleared, [5, 1, by])),
      ev(MYCELIUM_EVENTS.node, [5, NODE_REASON.corpses]),
    ];
    for (const e of samples) expect(CHRONICLE_TEMPLATES[e.type], e.type).toBeDefined();
    expectKeys(es, samples);
  });
});

function expectKeys(es: Readonly<Record<string, string>>, samples: readonly SimEvent[]): void {
  for (const e of samples) {
    const line = CHRONICLE_TEMPLATES[e.type]?.(e, CONTENT);
    const key = line?.key ?? '';
    expect(es[key] ?? es[`${key}.other`], key).toBeDefined();
    for (const p of Object.values(line?.params ?? {})) {
      if (typeof p === 'object') expect(es[p.key], p.key).toBeDefined();
    }
  }
}
