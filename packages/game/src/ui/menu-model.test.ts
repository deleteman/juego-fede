import { CONTENT, createTranslator } from '@barbecho/content';
import { CHOICE, createFrame, placesOf, type Place } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { buildMenu } from './menu-model';

const t = createTranslator(CONTENT, 'es');
const items = Object.keys(CONTENT.items).sort();
const stores = Object.keys(CONTENT.stores).sort();
const place = (id: string): Place => {
  const p = placesOf(CONTENT).find((q) => q.id === id);
  if (p === undefined) throw new Error(`falta ${id}`);
  return p;
};

function frameWith(backpack: [string, number][], silo: [string, number][] = []): ReturnType<typeof createFrame> {
  const f = createFrame(1, 1);
  backpack.forEach(([id, qty], j) => {
    f.bpItem[j] = items.indexOf(id) + 1;
    f.bpQty[j] = qty;
  });
  f.backpackCount = backpack.length;
  silo.forEach(([id, qty], j) => {
    f.stStore[j] = stores.indexOf('silo') + 1;
    f.stItem[j] = items.indexOf(id) + 1;
    f.stQty[j] = qty;
  });
  f.storedCount = silo.length;
  return f;
}

describe('menu-model', () => {
  it('pone la mochila a la izquierda y el silo a la derecha, y cada fila mueve todo el objeto', () => {
    const m = buildMenu(
      { kind: 'place', place: place('silo') },
      frameWith([['wheat', 5]], [['wheat', 30]]),
      CONTENT,
      t,
    );
    expect(m.columns).toEqual(['la mochila', 'el silo']);
    expect(m.rows.map((r) => [r.column, r.label])).toEqual([
      [0, 'trigo ×5'],
      [1, 'trigo ×30'],
    ]);
    expect(m.rows[0]?.command).toMatchObject({ type: 'move', from: 'backpack', to: 'silo', item: 'wheat', qty: 5 });
    expect(m.rows[1]?.command).toMatchObject({ type: 'move', from: 'silo', to: 'backpack', qty: 30 });
  });

  it('vende al buhonero todo lo de una fila al precio de la sim', () => {
    const m = buildMenu({ kind: 'place', place: place('peddler') }, frameWith([['tomato', 3]]), CONTENT, t);
    expect(m.rows[0]?.command).toEqual({ type: 'sell', vendor: 'peddler', item: 'tomato', qty: 3 });
    expect(m.rows[0]?.label).toMatch(/^tomates ×3 · \d+ c\/u$/);
  });

  it('vende cal, cerillas y chatarra de una en una a la derecha y no deja comprar sin monedas', () => {
    const f = frameWith([]);
    f.coins = 3;
    const m = buildMenu({ kind: 'place', place: place('peddler') }, f, CONTENT, t);
    expect(m.columns).toEqual(['Le vendes', 'Te vende']);
    const buying = m.rows.filter((r) => r.column === 1);
    expect(buying.map((r) => r.label)).toEqual(['cal · 4 · no te alcanza', 'cerillas · 3', 'chatarra · 2']);
    expect(buying[0]?.command).toBeNull();
    expect(buying[1]?.command).toEqual({ type: 'buy', vendor: 'peddler', item: 'matches', qty: 1 });
  });

  it('ofrece solo las labores que caben en el tile y cierra al elegir', () => {
    const m = buildMenu(
      { kind: 'choose', x: 2, y: 5, choices: CHOICE.lime | CHOICE.ignite, tool: 'hands' },
      frameWith([]),
      CONTENT,
      t,
    );
    expect(m.rows.map((r) => r.command)).toEqual([
      { type: 'lime', x: 2, y: 5, tool: 'hands' },
      { type: 'ignite', x: 2, y: 5, tool: 'hands' },
    ]);
    expect(m.rows.every((r) => r.close)).toBe(true);
  });

  it('lista las recetas con el chip de lo que piden y las deja pulsar cuando la mochila alcanza', () => {
    const m = buildMenu({ kind: 'place', place: place('kitchen') }, frameWith([['flour', 3]]), CONTENT, t);
    expect(m.rows.map((r) => r.label)).toEqual(['hornear pan · 2 h']);
    expect(m.rows[0]?.costs).toEqual([{ item: 'flour', have: 3, need: 2 }]);
    expect(m.rows[0]?.command).toEqual({ type: 'process', station: 'kitchen', recipe: 'bake-bread' });
  });

  it('atenúa la receta que no te alcanza: chip con lo que tienes y fila sin comando', () => {
    const m = buildMenu({ kind: 'place', place: place('workbench') }, frameWith([['scrap', 1]]), CONTENT, t);
    const hinges = m.rows.find((r) => r.label.startsWith('martillar bisagras'));
    const nails = m.rows.find((r) => r.label.startsWith('martillar clavos'));
    expect(hinges?.costs).toEqual([{ item: 'scrap', have: 1, need: 2 }]);
    expect(hinges?.command).toBeNull();
    expect(nails?.command).toEqual({ type: 'process', station: 'workbench', recipe: 'hammer-nails' });
  });

  it('ofrece sembrar solo lo de la estación y cierra al elegir', () => {
    const m = buildMenu({ kind: 'plant', x: 3, y: 4, tool: 'hands' }, frameWith([]), CONTENT, t);
    expect(m.rows.length).toBeGreaterThan(0);
    for (const r of m.rows) {
      expect(r.close).toBe(true);
      expect(r.command).toMatchObject({ type: 'plant', x: 3, y: 4, tool: 'hands' });
    }
  });

  it('ofrece refugiarse o salir al atardecer cuando está junto a la cama de casa', () => {
    const f = frameWith([]);
    [f.playerX, f.playerY] = CONTENT.sites['house']?.bed ?? [0, 0];
    const m = buildMenu({ kind: 'dusk' }, f, CONTENT, t);
    expect(m.rows.map((r) => r.command?.type ?? null)).toEqual(['sleep', null]);
  });

  it('no ofrece dormir al atardecer cuando está lejos de la cama: lo dice y deja salir', () => {
    const f = frameWith([]);
    f.playerX = 40;
    f.playerY = 40;
    const m = buildMenu({ kind: 'dusk' }, f, CONTENT, t);
    expect(m.rows.map((r) => [r.label, r.command])).toEqual([
      [t('ui.dusk.far'), null],
      [t('ui.dusk.stay'), null],
    ]);
  });
});
