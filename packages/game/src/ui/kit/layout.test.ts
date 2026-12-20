import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { FIT, box, fill, fixed, layoutRoot, setHidden, setText, textBox, type Dim, type LayoutNode } from './layout';
import { BODY } from './font';

/** Medida de prueba: 4 px por carácter, sin hueco final; líneas de 10. */
const M = { lineHeight: 10, width: (s: string) => s.length * 4 };

function walk(n: LayoutNode, f: (n: LayoutNode) => void): void {
  f(n);
  for (const c of n.children) if (!c.hidden) walk(c, f);
}

function checkInvariants(root: LayoutNode): void {
  walk(root, (n) => {
    for (const v of [n.x, n.y, n.width, n.height]) expect(Number.isInteger(v)).toBe(true);
    const kids = n.children.filter((c) => !c.hidden);
    for (const c of kids) {
      expect(c.x).toBeGreaterThanOrEqual(n.x);
      expect(c.y).toBeGreaterThanOrEqual(n.y);
      expect(c.x + c.width).toBeLessThanOrEqual(n.x + n.width);
      expect(c.y + c.height).toBeLessThanOrEqual(n.y + n.height);
    }
    for (let i = 0; i < kids.length; i++)
      for (let j = i + 1; j < kids.length; j++) {
        const a = kids[i]!;
        const b = kids[j]!;
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    if (n.text) {
      const innerW = n.width - 2 * n.padX;
      const innerH = n.height - 2 * n.padY;
      for (const line of n.text.lines) expect(n.text.measure.width(line)).toBeLessThanOrEqual(innerW);
      expect(n.text.lines.length * n.text.measure.lineHeight).toBeLessThanOrEqual(innerH);
    }
  });
}

const dim: fc.Arbitrary<Dim> = fc.oneof(
  fc.integer({ min: 0, max: 120 }).map(fixed),
  fc.constant(FIT),
  fc.integer({ min: 0, max: 40 }).map((m) => fill(m)),
);
const opts = fc.record({
  dir: fc.constantFrom('row' as const, 'col' as const),
  pad: fc.integer({ min: 0, max: 6 }),
  gap: fc.integer({ min: 0, max: 6 }),
  w: dim,
  h: dim,
  align: fc.constantFrom('start' as const, 'center' as const, 'end' as const),
  justify: fc.constantFrom('start' as const, 'center' as const, 'end' as const),
});
const words = fc.array(fc.constantFrom('pila', 'cable', 'placa', 'presión', 'x', 'supercalifragilístico'), {
  maxLength: 8,
});
const tree: fc.Arbitrary<LayoutNode> = fc.letrec<{ node: LayoutNode }>((tie) => ({
  node: fc.oneof(
    { depthSize: 'small', withCrossShrink: true },
    fc
      .tuple(opts, words, fc.integer({ min: 1, max: 4 }))
      .map(([o, ws, maxLines]) => textBox(ws.join(' '), M, { ...o, maxLines })),
    fc.tuple(opts, fc.array(tie('node'), { maxLength: 4 })).map(([o, kids]) => box(o, kids)),
  ),
})).node;

describe('layout', () => {
  it('cumple los invariantes en árboles al azar: enteros, dentro del padre, sin solapes, texto que cabe', () => {
    fc.assert(
      fc.property(tree, fc.integer({ min: 0, max: 480 }), fc.integer({ min: 0, max: 270 }), (root, w, h) => {
        layoutRoot(root, 3, 5, w, h);
        expect(root.width).toBe(w);
        expect(root.height).toBe(h);
        checkInvariants(root);
      }),
      { numRuns: 400 },
    );
  });

  it('reparte lo que sobra entre los fill y coloca en fila con relleno y hueco', () => {
    const a = box({ w: fixed(20), h: fixed(10) });
    const b = box({ w: fill(), h: fill() });
    const c = box({ w: fill(), h: fixed(4) });
    const root = box({ dir: 'row', pad: 2, gap: 4, align: 'center', w: fixed(100), h: fixed(30) }, [a, b, c]);
    layoutRoot(root, 0, 0, 100, 30);
    // 100 − 2·2 − 2·4 − 20 = 68 → 34 y 34.
    expect([a.x, a.width, b.x, b.width, c.x, c.width]).toEqual([2, 20, 26, 34, 64, 34]);
    expect([a.y, b.y, b.height, c.y]).toEqual([10, 2, 26, 13]);
  });

  it('salta de línea y corta con «…» al llegar a maxLines', () => {
    const t = textBox('placa de presión con cable', M, { maxLines: 2 });
    layoutRoot(box({ w: fixed(40) }, [t]), 0, 0, 40, 100);
    expect(t.text?.lines).toEqual(['placa de', 'presión…']);
  });

  it('una línea que no cabe se corta con «…» y nunca se sale', () => {
    const t = textBox('Placa de presión', M, { maxLines: 1, w: fill() });
    const root = box({ dir: 'row' }, [box({ w: fixed(30) }), t]);
    layoutRoot(root, 0, 0, 60, 20);
    expect(t.width).toBe(30);
    expect(t.text?.lines).toEqual(['Placa…']);
  });

  it('con poco alto, el texto pierde líneas y la última lleva «…»', () => {
    const t = textBox('uno dos tres cuatro', M, { w: fill(), h: fill() });
    layoutRoot(box({ w: fill(), h: fill() }, [t]), 0, 0, 30, 25);
    expect(t.text?.lines).toEqual(['uno dos', 'tres…']);
  });

  it('solo recalcula con la bandera sucia, y un hijo oculto no ocupa sitio', () => {
    const a = box({ w: fixed(10), h: fixed(10) });
    const t = textBox('hola', M);
    const root = box({ dir: 'row', gap: 2 }, [a, t]);
    expect(layoutRoot(root, 0, 0, 100, 20)).toBe(true);
    expect(layoutRoot(root, 0, 0, 100, 20)).toBe(false);
    setText(t, 'hola');
    expect(layoutRoot(root, 0, 0, 100, 20)).toBe(false);
    setText(t, 'adiós');
    expect(layoutRoot(root, 0, 0, 100, 20)).toBe(true);
    expect(t.x).toBe(12);
    setHidden(a, true);
    expect(layoutRoot(root, 0, 0, 100, 20)).toBe(true);
    expect(t.x).toBe(0);
    expect(layoutRoot(root, 0, 0, 120, 20)).toBe(true);
  });

  it('rechaza medidas que no son enteras', () => {
    expect(() => fixed(1.5)).toThrow();
    expect(() => box({ pad: -1 })).toThrow();
  });

  it('mide con la fuente real: «Placa de presión» cabe en la ficha de 168 px', () => {
    expect(BODY.width('Placa de presión')).toBeLessThan(168);
    expect(BODY.width('Placa de presión')).toBeGreaterThan(50);
  });
});
