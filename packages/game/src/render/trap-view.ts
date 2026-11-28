// Trampas montadas (3.3a2): cada pieza con su silueta y su sombra, los cables tendidos por el suelo y la señal que
// corre por ellos. Un nodo encendido brilla y un pulso recorre cada cable con señal, de su origen a su destino; una
// pieza mecánica sin tensar (o una batería vacía) se ve apagada. Solo lee `frame.traps`: qué se enciende lo decide
// la sim. Sprites del pool, creados la primera vez que hacen falta; nada se crea por frame.
import { CONTENT, type Content } from '@barbecho/content';
import { MAX_WIRE_VIEWS, TRAP_FLAG, WIRE_FLAG, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import { ySortFrame } from './depth';
import { fxKey } from './fx/combat-fx';
import { PX } from './fx/combat-looks';
import { spriteShadowKey, SHADOW_ALPHA } from './shadows';
import { frameOf, opaqueBottom, SHEET_KEY } from './sheet';

/** Textura del brillo del nodo y del pulso; Preload la carga con `fxKey`. */
export const TRAP_VIEW_TEXTURES: readonly string[] = ['circle_05'];

/** A ras de suelo: no se alzan, no proyectan sombra ni se ordenan por Y. */
const FLAT: ReadonlySet<string> = new Set(['pressure-plate', 'pit']);
/** Llevan cuerda: sin tensar se ven apagadas hasta rearmarlas. */
const MECHANICAL: ReadonlySet<string> = new Set(['pressure-plate', 'tripwire', 'pit', 'blade']);
const SPENT_TINT = 0x8a8478;
const WIRE_IDLE = 0x3d2516;
const WIRE_ON = 0xffd25a;
const TRIP_LINE = 0xaab4bc;
/** Lo que tarda un pulso en recorrer un cable, en ms. */
const PULSE_MS = 500;

/** Fase (0–1) del pulso del cable `w` en `ms`: desfasados por cable para que no laten a la vez. */
export function pulsePhase(ms: number, w: number): number {
  const t = (ms + w * 137) % PULSE_MS;
  return t / PULSE_MS;
}

/** True si la segunda estaca (x2, y2) de la fila `r` está más cerca de (tx, ty) que la primera. */
export function nearerSecond(
  x: Int16Array,
  y: Int16Array,
  x2: Int16Array,
  y2: Int16Array,
  r: number,
  tx: number,
  ty: number,
): boolean {
  const d1 = Math.abs((x[r] ?? 0) - tx) + Math.abs((y[r] ?? 0) - ty);
  const d2 = Math.abs((x2[r] ?? 0) - tx) + Math.abs((y2[r] ?? 0) - ty);
  return d2 < d1;
}

type Kind = { frame: number; shadow: string; flat: boolean; mechanical: boolean; battery: boolean };

type Slot = { body: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image };

export type TrapView = {
  onSnapshot(frame: Readonly<SnapshotFrame>): void;
  update(nowMs: number): void;
};

export type TrapDepths = { readonly ground: number; readonly shadow: number; readonly lit: number };

export function createTrapView(scene: Phaser.Scene, content: Content, depths: TrapDepths): TrapView {
  const kinds: Kind[] = content.componentOrder.map((id) => {
    const behavior = content.components[id]?.behavior ?? '';
    const frame = frameOf(content.render.components[id] ?? 'custom:trap-timer');
    return {
      frame,
      shadow: spriteShadowKey(scene, frame),
      flat: FLAT.has(behavior),
      mechanical: MECHANICAL.has(behavior),
      battery: behavior === 'battery',
    };
  });
  const tripwire = kinds[content.componentOrder.indexOf('tripwire')] ?? kinds[0];
  const wires = scene.add.graphics().setDepth(depths.ground);
  const slots: Slot[] = [];
  /** Segunda estaca de cada cable trampa, por fila. */
  const posts: Slot[] = [];
  const pulses: Phaser.GameObjects.Image[] = [];
  /** Cables con señal de este snapshot: extremos en px de mundo. */
  const ax = new Float32Array(MAX_WIRE_VIEWS);
  const ay = new Float32Array(MAX_WIRE_VIEWS);
  const bx = new Float32Array(MAX_WIRE_VIEWS);
  const by = new Float32Array(MAX_WIRE_VIEWS);
  let lit = 0;
  let shownSlots = 0;
  let shownPosts = 0;

  const make = (): Slot => {
    const body = scene.add.image(0, 0, SHEET_KEY, kinds[0]?.frame ?? 0).setOrigin(0, 0);
    const shadow = scene.add
      .image(0, 0, kinds[0]?.shadow ?? '')
      .setOrigin(0.5, 0)
      .setAlpha(SHADOW_ALPHA);
    shadow.setDepth(depths.shadow);
    const glow = scene.add
      .image(0, 0, fxKey('circle_05'))
      .setBlendMode('ADD')
      .setTint(WIRE_ON)
      .setScale(12 * PX)
      .setAlpha(0.8)
      .setDepth(depths.lit);
    return { body, shadow, glow };
  };
  const hide = (s: Slot | undefined): void => {
    s?.body.setVisible(false);
    s?.shadow.setVisible(false);
    s?.glow.setVisible(false);
  };
  /** Pinta la pieza `k` en la casilla (tx, ty); `spent` la apaga, `on` enciende su nodo. */
  const paint = (s: Slot, k: Kind, tx: number, ty: number, spent: boolean, on: boolean): void => {
    const x = tx * TILE;
    const y = ty * TILE;
    s.body
      .setFrame(k.frame)
      .setPosition(x, y)
      .setDepth(k.flat ? depths.ground + 0.001 : ySortFrame(y, k.frame))
      .setVisible(true);
    if (spent) s.body.setTint(SPENT_TINT);
    else s.body.clearTint();
    if (k.flat) s.shadow.setVisible(false);
    else
      s.shadow
        .setTexture(k.shadow)
        .setPosition(x + TILE / 2, y + opaqueBottom(k.frame) + 1)
        .setVisible(true);
    s.glow.setPosition(x + TILE / 2, y + TILE / 2).setVisible(on);
  };

  return {
    onSnapshot(frame) {
      const t = frame.traps;
      let p = 0;
      for (let r = 0; r < t.count; r++) {
        const k = kinds[t.kind[r] ?? 0];
        if (k === undefined) continue;
        const flags = t.flags[r] ?? 0;
        const on = (flags & TRAP_FLAG.on) !== 0;
        const spent = (k.mechanical && (flags & TRAP_FLAG.armed) === 0) || (k.battery && t.charge[r] === 0);
        while (slots.length <= r) slots.push(make());
        const s = slots[r];
        if (s !== undefined) paint(s, k, t.x[r] ?? 0, t.y[r] ?? 0, spent, on);
        if (k === tripwire && tripwire !== undefined) {
          while (posts.length <= p) posts.push(make());
          const post = posts[p];
          if (post !== undefined) paint(post, tripwire, t.x2[r] ?? 0, t.y2[r] ?? 0, spent, false);
          p++;
        }
      }
      for (let r = t.count; r < shownSlots; r++) hide(slots[r]);
      for (let q = p; q < shownPosts; q++) hide(posts[q]);
      shownSlots = t.count;
      shownPosts = p;

      // Cables por el suelo, de centro a centro; el alambre del cable trampa, tenso entre sus estacas.
      wires.clear();
      for (let r = 0; r < t.count; r++) {
        if (kinds[t.kind[r] ?? 0] !== tripwire || ((t.flags[r] ?? 0) & TRAP_FLAG.armed) === 0) continue;
        wires.lineStyle(1, TRIP_LINE, 0.9);
        wires.lineBetween(
          (t.x[r] ?? 0) * TILE + TILE / 2,
          (t.y[r] ?? 0) * TILE + TILE / 2 + 2,
          (t.x2[r] ?? 0) * TILE + TILE / 2,
          (t.y2[r] ?? 0) * TILE + TILE / 2 + 2,
        );
      }
      lit = 0;
      for (let w = 0; w < t.wireCount; w++) {
        const from = t.wireFrom[w] ?? 0;
        const to = t.wireTo[w] ?? 0;
        const tx = t.x[to] ?? 0;
        const ty = t.y[to] ?? 0;
        // El cable trampa tiene dos estacas: el cable sale de la que queda más cerca del destino.
        const far = kinds[t.kind[from] ?? 0] === tripwire && nearerSecond(t.x, t.y, t.x2, t.y2, from, tx, ty);
        const x0 = ((far ? t.x2[from] : t.x[from]) ?? 0) * TILE + TILE / 2;
        const y0 = ((far ? t.y2[from] : t.y[from]) ?? 0) * TILE + TILE / 2 + 4;
        const x1 = tx * TILE + TILE / 2;
        const y1 = ty * TILE + TILE / 2 + 4;
        const on = ((t.wireFlags[w] ?? 0) & WIRE_FLAG.on) !== 0;
        wires.lineStyle(1, on ? WIRE_ON : WIRE_IDLE, on ? 1 : 0.8);
        wires.lineBetween(x0, y0, x1, y1);
        if (!on) continue;
        ax[lit] = x0;
        ay[lit] = y0;
        bx[lit] = x1;
        by[lit] = y1;
        lit++;
      }
      while (pulses.length < lit)
        pulses.push(
          scene.add
            .image(0, 0, fxKey('circle_05'))
            .setBlendMode('ADD')
            .setTint(WIRE_ON)
            .setScale(5 * PX)
            .setDepth(depths.lit),
        );
      for (let i = 0; i < pulses.length; i++) pulses[i]?.setVisible(i < lit);
    },
    update(nowMs) {
      for (let i = 0; i < lit; i++) {
        const k = pulsePhase(nowMs, i);
        const x0 = ax[i] ?? 0;
        const y0 = ay[i] ?? 0;
        pulses[i]?.setPosition(x0 + ((bx[i] ?? 0) - x0) * k, y0 + ((by[i] ?? 0) - y0) * k);
      }
    },
  };
}

/** Frame de la pieza `id` (para la paleta de montar). */
export function componentFrame(id: string): number {
  return frameOf(CONTENT.render.components[id] ?? 'custom:trap-timer');
}
