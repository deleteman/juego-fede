// Layout puro de la UI (ADR 0006), sin Phaser: cajas en fila o columna con relleno, hueco, ancho fijo, «lo que pida
// el contenido» o «el resto», y alineación. Dos pasadas por eje (medir de abajo arriba y colocar de arriba abajo),
// salida en píxeles enteros, y todo hijo dentro de su padre: si no cabe, encoge, y un texto salta de línea o se corta
// con «…». Solo recalcula con la bandera sucia; sin cambios, `layoutRoot` no toca nada ni crea objetos.
import { wrapText, type Measure } from './wrap';

export type Dim =
  | { readonly kind: 'fixed'; readonly px: number }
  | { readonly kind: 'fit' }
  | { readonly kind: 'fill'; readonly min: number };
export const fixed = (px: number): Dim => ({ kind: 'fixed', px: int(px) });
export const FIT: Dim = { kind: 'fit' };
export const fill = (min = 0): Dim => ({ kind: 'fill', min: int(min) });

export type Align = 'start' | 'center' | 'end';
export type Dir = 'row' | 'col';

export type TextSpec = { value: string; maxLines: number; readonly measure: Measure; readonly lines: string[] };

export type LayoutNode = {
  readonly dir: Dir;
  readonly pad: number;
  readonly gap: number;
  readonly w: Dim;
  readonly h: Dim;
  /** Eje cruzado. */
  readonly align: Align;
  /** Eje principal, para el sitio que sobra cuando ningún hijo es `fill`. */
  readonly justify: Align;
  readonly children: LayoutNode[];
  parent: LayoutNode | null;
  readonly text: TextSpec | null;
  /** Oculto: ni ocupa sitio ni cuenta para el hueco (los componentes del pool se ocultan, no se quitan). */
  hidden: boolean;
  dirty: boolean;
  /** Salida, en píxeles enteros y coordenadas de pantalla. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Relleno efectivo en cada eje: el pedido, o menos si la caja no llega al doble. */
  padX: number;
  padY: number;
  /** Medida intrínseca de la primera pasada. */
  mw: number;
  mh: number;
};

export type BoxOpts = Partial<Pick<LayoutNode, 'dir' | 'pad' | 'gap' | 'w' | 'h' | 'align' | 'justify'>>;

function int(n: number): number {
  if (!Number.isInteger(n) || n < 0) throw new Error(`layout: ${n} no es un entero ≥ 0`);
  return n;
}

function node(opts: BoxOpts, children: LayoutNode[], text: TextSpec | null): LayoutNode {
  const n: LayoutNode = {
    dir: opts.dir ?? 'col',
    pad: int(opts.pad ?? 0),
    gap: int(opts.gap ?? 0),
    w: opts.w ?? FIT,
    h: opts.h ?? FIT,
    align: opts.align ?? 'start',
    justify: opts.justify ?? 'start',
    children,
    parent: null,
    text,
    hidden: false,
    dirty: true,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    padX: 0,
    padY: 0,
    mw: 0,
    mh: 0,
  };
  for (const c of children) c.parent = n;
  return n;
}

export function box(opts: BoxOpts, children: LayoutNode[] = []): LayoutNode {
  return node(opts, children, null);
}

/** Caja de texto; `maxLines` 1 corta con «…» en vez de saltar. */
export function textBox(value: string, measure: Measure, opts: BoxOpts & { maxLines?: number } = {}): LayoutNode {
  return node(opts, [], { value, maxLines: opts.maxLines ?? Infinity, measure, lines: [] });
}

/** Añade un hijo al final; para montar un panel antes que su contenido (el fondo se crea primero y queda debajo). */
export function attach(parent: LayoutNode, child: LayoutNode): void {
  if (parent.text) throw new Error('layout: un texto no tiene hijos');
  child.parent = parent;
  parent.children.push(child);
  markDirty(parent);
}

export function markDirty(n: LayoutNode): void {
  let p: LayoutNode | null = n;
  while (p) {
    p.dirty = true;
    p = p.parent;
  }
}

export function setText(n: LayoutNode, value: string): void {
  if (!n.text || n.text.value === value) return;
  n.text.value = value;
  markDirty(n);
}

export function setHidden(n: LayoutNode, hidden: boolean): void {
  if (n.hidden === hidden) return;
  n.hidden = hidden;
  markDirty(n);
}

/** Coloca el árbol en el rectángulo dado si algo cambió. Devuelve si recalculó. */
export function layoutRoot(root: LayoutNode, x: number, y: number, w: number, h: number): boolean {
  const rx = Math.floor(x);
  const ry = Math.floor(y);
  const rw = Math.max(0, Math.floor(w));
  const rh = Math.max(0, Math.floor(h));
  if (!root.dirty && root.x === rx && root.y === ry && root.width === rw && root.height === rh) return false;
  measureW(root);
  resolveW(root, rw);
  measureH(root);
  resolveH(root, rh);
  place(root, rx, ry);
  clean(root);
  return true;
}

function clean(n: LayoutNode): void {
  n.dirty = false;
  for (const c of n.children) clean(c);
}

const ofDim = (d: Dim, measured: number): number => (d.kind === 'fixed' ? d.px : d.kind === 'fill' ? d.min : measured);

function widest(t: TextSpec): number {
  let w = 0;
  for (const line of t.value.split('\n')) w = Math.max(w, t.measure.width(line));
  return w;
}

function measureW(n: LayoutNode): void {
  let content = 0;
  if (n.text) content = widest(n.text);
  else {
    let k = 0;
    for (const c of n.children) {
      if (c.hidden) continue;
      measureW(c);
      content = n.dir === 'row' ? content + c.mw : Math.max(content, c.mw);
      k++;
    }
    if (n.dir === 'row' && k > 1) content += n.gap * (k - 1);
  }
  n.mw = ofDim(n.w, content + 2 * n.pad);
}

function measureH(n: LayoutNode): void {
  let content = 0;
  if (n.text) content = n.text.lines.length * n.text.measure.lineHeight;
  else {
    let k = 0;
    for (const c of n.children) {
      if (c.hidden) continue;
      measureH(c);
      content = n.dir === 'col' ? content + c.mh : Math.max(content, c.mh);
      k++;
    }
    if (n.dir === 'col' && k > 1) content += n.gap * (k - 1);
  }
  n.mh = ofDim(n.h, content + 2 * n.pad);
}

/**
 * Reparte `inner` entre los hijos visibles por el eje `axis`. En el eje principal: cada uno su medida, lo que sobra
 * a partes iguales entre los `fill` y, si falta, encogen primero los `fit`, luego los `fill` y al final los fijos,
 * desde el último. En el cruzado: `fill` estira y los demás se recortan a `inner`.
 */
function distribute(n: LayoutNode, axis: 'w' | 'h', inner: number, apply: (c: LayoutNode, size: number) => void): void {
  const main = (axis === 'w') === (n.dir === 'row');
  let k = 0;
  let total = 0;
  let fills = 0;
  for (const c of n.children) {
    if (c.hidden) continue;
    k++;
    total += axis === 'w' ? c.mw : c.mh;
    if (c[axis].kind === 'fill') fills++;
  }
  if (k === 0) return;
  if (!main) {
    for (const c of n.children) {
      if (c.hidden) continue;
      const m = axis === 'w' ? c.mw : c.mh;
      apply(c, c[axis].kind === 'fill' ? inner : Math.min(m, inner));
    }
    return;
  }
  const room = Math.max(0, inner - gapOf(n, inner, k) * (k - 1));
  const free = room - total;
  // Sobra: a los `fill`, con el resto de la división a los primeros.
  const share = fills > 0 && free > 0 ? Math.floor(free / fills) : 0;
  let extra = fills > 0 && free > 0 ? free - share * fills : 0;
  // Falta: cuánto encoge cada clase, del último al primero.
  let deficit = Math.max(0, -free);
  const cut = (kind: Dim['kind']): void => {
    for (let i = n.children.length - 1; i >= 0 && deficit > 0; i--) {
      const c = n.children[i];
      if (!c || c.hidden || c[axis].kind !== kind) continue;
      const m = axis === 'w' ? c.mw : c.mh;
      const d = Math.min(m, deficit);
      if (axis === 'w') c.mw = m - d;
      else c.mh = m - d;
      deficit -= d;
    }
  };
  cut('fit');
  cut('fill');
  cut('fixed');
  for (const c of n.children) {
    if (c.hidden) continue;
    let size = axis === 'w' ? c.mw : c.mh;
    if (c[axis].kind === 'fill' && free > 0) {
      size += share + (extra > 0 ? 1 : 0);
      if (extra > 0) extra--;
    }
    apply(c, size);
  }
}

function resolveW(n: LayoutNode, w: number): void {
  n.width = w;
  n.padX = Math.min(n.pad, Math.floor(w / 2));
  const inner = w - 2 * n.padX;
  if (n.text) {
    wrapText(n.text.value, inner, n.text.maxLines, n.text.measure, n.text.lines);
    return;
  }
  distribute(n, 'w', inner, resolveW);
}

function resolveH(n: LayoutNode, h: number): void {
  n.height = h;
  n.padY = Math.min(n.pad, Math.floor(h / 2));
  const inner = h - 2 * n.padY;
  if (n.text) {
    const fit = Math.floor(inner / n.text.measure.lineHeight);
    if (n.text.lines.length > fit) {
      const keep = Math.min(fit, n.text.maxLines);
      wrapText(n.text.value, n.width - 2 * n.padX, keep, n.text.measure, n.text.lines);
    }
    return;
  }
  distribute(n, 'h', inner, resolveH);
}

/** Hueco entre `k` hijos: el pedido, o menos si ni los huecos caben en `inner`. */
const gapOf = (n: LayoutNode, inner: number, k: number): number =>
  k > 1 ? Math.min(n.gap, Math.floor(inner / (k - 1))) : 0;

const offset = (a: Align, room: number): number => (a === 'start' ? 0 : a === 'end' ? room : Math.floor(room / 2));

function place(n: LayoutNode, x: number, y: number): void {
  n.x = x;
  n.y = y;
  if (n.text) return;
  const row = n.dir === 'row';
  const padMain = row ? n.padX : n.padY;
  const padCross = row ? n.padY : n.padX;
  const innerMain = (row ? n.width : n.height) - 2 * padMain;
  const innerCross = (row ? n.height : n.width) - 2 * padCross;
  let used = 0;
  let k = 0;
  for (const c of n.children) {
    if (c.hidden) continue;
    used += row ? c.width : c.height;
    k++;
  }
  const gap = gapOf(n, innerMain, k);
  if (k > 1) used += gap * (k - 1);
  let cursor = padMain + offset(n.justify, Math.max(0, innerMain - used));
  for (const c of n.children) {
    if (c.hidden) continue;
    const cross = padCross + offset(n.align, Math.max(0, innerCross - (row ? c.height : c.width)));
    if (row) place(c, x + cursor, y + cross);
    else place(c, x + cross, y + cursor);
    cursor += (row ? c.width : c.height) + gap;
  }
}
