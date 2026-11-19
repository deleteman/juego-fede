// Solares (la casa): las piezas de cada etapa (house-layout.ts) en un pool fijo de sprites por solar. Cuando el
// snapshot cambia la etapa se recolocan y se repintan las sombras; cada golpe hace temblar el solar.
// Qué etapa toca lo decide la sim (snapshot v13, `sites`); el polvo y las astillas, combat-fx.ts.
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { maxPieces, siteCasters, sitePieces, type SiteLayer } from './house-layout';
import type { ShadowCaster } from './shadows';
import { SHEET_KEY } from './sheet';

/** Duración de la sacudida (s), amplitud (px) y vueltas: como un árbol al hachazo, pero más corta. */
const SHAKE_S = 0.2;
const SHAKE_PX = 1;
const SHAKE_TURNS = 3;
/** Sin etapa leída todavía. */
const UNSEEN = 255;

export type HouseDepths = Readonly<Record<SiteLayer, number>>;

export type HouseView = {
  /** Sombras de todos los solares en su etapa actual; shadows.ts las lee en cada repintado. */
  readonly casters: readonly ShadowCaster[];
  onSnapshot(frame: Readonly<SnapshotFrame>, repaintShadows: () => void): void;
  /** Hace temblar el solar que contiene `tile` (un golpe que no lo termina). */
  shake(tile: number): void;
  update(deltaMs: number): void;
};

export function createHouseView(scene: Phaser.Scene, depths: HouseDepths): HouseView {
  const n = CONTENT.siteOrder.length;
  const pools: Phaser.GameObjects.Sprite[][] = [];
  const baseX: number[][] = [];
  for (let k = 0; k < n; k++) {
    const pool: Phaser.GameObjects.Sprite[] = [];
    for (let j = 0; j < maxPieces(k); j++) pool.push(scene.add.sprite(0, 0, SHEET_KEY, 0).setVisible(false));
    pools.push(pool);
    baseX.push(new Array<number>(pool.length).fill(0));
  }
  const shown = new Uint8Array(n).fill(UNSEEN);
  const casters: ShadowCaster[] = [];
  let shaking = -1;
  let left = 0;

  const place = (k: number, stage: number): void => {
    const pool = pools[k] ?? [];
    const xs = baseX[k] ?? [];
    const pieces = sitePieces(k, stage);
    for (let j = 0; j < pool.length; j++) {
      const s = pool[j];
      const p = pieces[j];
      if (s === undefined) continue;
      if (p === undefined) {
        s.setVisible(false);
        continue;
      }
      xs[j] = p.x;
      s.setFrame(p.frame).setPosition(p.x, p.y).setFlipX(p.flipX).setDepth(depths[p.layer]).setVisible(true);
    }
  };
  const stop = (): void => {
    const pool = pools[shaking] ?? [];
    const xs = baseX[shaking] ?? [];
    for (let j = 0; j < pool.length; j++) pool[j]?.setX(xs[j] ?? 0);
    shaking = -1;
    left = 0;
  };

  return {
    casters,
    onSnapshot(frame, repaintShadows) {
      let changed = false;
      for (let k = 0; k < n; k++) {
        const stage = k < frame.sites.count ? (frame.sites.stage[k] ?? 0) : 0;
        if (stage === shown[k]) continue;
        if (shaking === k) stop();
        shown[k] = stage;
        place(k, stage);
        changed = true;
      }
      if (!changed) return;
      casters.length = 0;
      for (let k = 0; k < n; k++) for (const c of siteCasters(k, shown[k] ?? 0)) casters.push(c);
      repaintShadows();
    },
    shake(tile) {
      const w = CONTENT.terrain.width;
      const x = tile % w;
      const y = (tile - x) / w;
      for (let k = 0; k < n; k++) {
        const d = CONTENT.sites[CONTENT.siteOrder[k] ?? ''];
        if (d === undefined) continue;
        const [ox, oy] = d.origin;
        if (x < ox || y < oy || x >= ox + d.size[0] || y >= oy + d.size[1]) continue;
        if (shaking >= 0) stop();
        shaking = k;
        left = SHAKE_S;
        return;
      }
    },
    update(deltaMs) {
      if (shaking < 0) return;
      left -= deltaMs / 1000;
      if (left <= 0) return stop();
      const k = left / SHAKE_S;
      const dx = Math.round(Math.sin((1 - k) * SHAKE_TURNS * 2 * Math.PI) * SHAKE_PX * k * 2) / 2;
      const pool = pools[shaking] ?? [];
      const xs = baseX[shaking] ?? [];
      // El suelo no tiembla: solo lo que se alza.
      for (let j = 0; j < pool.length; j++) {
        const s = pool[j];
        if (s?.visible === true && s.depth !== depths.floor) s.setX(Math.round((xs[j] ?? 0) + dx));
      }
    },
  };
}
