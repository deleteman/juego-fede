import { CONTENT, createTranslator } from '@barbecho/content';
import { createFrame, TRAP_FLAG } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { ACTION_BIT, actionsFor, buildCard, powered } from './card-model';

const t = createTranslator(CONTENT, 'es');
const kind = (id: string): number => CONTENT.componentOrder.indexOf(id);

/** Frame con piezas [componente, flags, carga] y cables [desde, hasta, puerto]. */
function frameWith(pieces: [string, number, number][], wires: [number, number, number][] = []) {
  const f = createFrame(1, 1);
  pieces.forEach(([c, flags, charge], r) => {
    f.traps.id[r] = r + 1;
    f.traps.kind[r] = kind(c);
    f.traps.flags[r] = flags;
    f.traps.charge[r] = charge;
  });
  f.traps.count = pieces.length;
  wires.forEach(([from, to, port], w) => {
    f.traps.wireFrom[w] = from;
    f.traps.wireTo[w] = to;
    f.traps.wirePort[w] = port;
  });
  f.traps.wireCount = wires.length;
  return f;
}

describe('card-model', () => {
  it('explica cada pieza de la paleta con su nombre y su descripción, sin claves sin traducir', () => {
    const f = createFrame(1, 1);
    for (const id of CONTENT.componentOrder) {
      const card = buildCard(CONTENT, t, id, f, -1);
      expect(card.title.length).toBeGreaterThan(0);
      expect(card.body).not.toContain('component.');
      expect(card.body).not.toMatch(/\{\w+\}/);
      for (const line of card.lines) expect(line).not.toContain('ui.build');
    }
  });

  it('pone los números de content en la descripción cuando la pieza los tiene', () => {
    const pit = CONTENT.components['pit'];
    const body = buildCard(CONTENT, t, 'pit', createFrame(1, 1), -1).body;
    expect(body).toContain(String(pit?.behavior === 'pit' ? pit.capacity : -1));
  });

  it('dice que una pieza eléctrica gasta batería y que una de cuerda se rearma, al elegirla', () => {
    const f = createFrame(1, 1);
    expect(buildCard(CONTENT, t, 'photocell', f, -1).lines).toContain(t('ui.build.card.power'));
    expect(buildCard(CONTENT, t, 'pit', f, -1).lines).toContain(t('ui.build.card.rope'));
    expect(buildCard(CONTENT, t, 'pit', f, -1).lines).not.toContain(t('ui.build.card.power'));
  });

  it('dice si una pieza colocada tiene corriente según los cables de una batería con carga', () => {
    const lit = frameWith(
      [
        ['battery', 0, 200],
        ['photocell', 0, 0],
      ],
      [[0, 1, 2]],
    );
    const flat = frameWith(
      [
        ['battery', 0, 0],
        ['photocell', 0, 0],
      ],
      [[0, 1, 2]],
    );
    const signal = frameWith(
      [
        ['battery', 0, 200],
        ['photocell', 0, 0],
      ],
      [[0, 1, 0]],
    );
    expect(powered(lit, 1)).toBe(true);
    expect(powered(flat, 1)).toBe(false);
    expect(powered(signal, 1)).toBe(false);
    expect(buildCard(CONTENT, t, 'photocell', flat, 1).lines).toContain(t('ui.build.card.unpowered'));
  });

  it('dice si una pieza de cuerda colocada está armada o saltó', () => {
    const f = frameWith([
      ['pit', TRAP_FLAG.armed, 0],
      ['blade', 0, 0],
    ]);
    expect(buildCard(CONTENT, t, 'pit', f, 0).lines).toContain(t('ui.build.card.armed'));
    expect(buildCard(CONTENT, t, 'blade', f, 1).lines).toContain(t('ui.build.card.sprung'));
  });

  it('ofrece probar solo en los sensores y rearmar solo en las piezas de cuerda', () => {
    expect(actionsFor(CONTENT, 'photocell')).toBe(ACTION_BIT.test | ACTION_BIT.remove);
    expect(actionsFor(CONTENT, 'tripwire')).toBe(ACTION_BIT.test | ACTION_BIT.rearm | ACTION_BIT.remove);
    expect(actionsFor(CONTENT, 'pit')).toBe(ACTION_BIT.rearm | ACTION_BIT.remove);
    expect(actionsFor(CONTENT, 'spotlight')).toBe(ACTION_BIT.remove);
  });
});
