// Solares (la casa): las piezas de cada etapa (house-layout.ts) en un pool fijo de sprites por solar. Cuando el
// snapshot cambia la etapa se recolocan y se repintan las sombras; cada golpe hace temblar el solar. Con el jugador
// dentro, el tejado y la fachada se desvanecen y se ve el interior.
// Qué etapa toca y si el jugador está dentro lo decide la sim (snapshot v14, `sites`); el polvo y las astillas,
// combat-fx.ts.
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { ySort } from './depth';
import { INNER_LAYERS, maxPieces, OUTSIDE_LAYERS, siteCasters, sitePieces, siteSortBases } from './house-layout';
import type { ShadowCaster } from './shadows';
import { opaqueBottom, SHEET_KEY } from './sheet';

/** Duración de la sacudida (s), amplitud (px) y vueltas: como un árbol al hachazo, pero más corta. */
const SHAKE_S = 0.2;
const SHAKE_PX = 1;
const SHAKE_TURNS = 3;
/** Sin etapa leída todavía. */
const UNSEEN = 255;
/** Segundos que tarda el tejado en desvanecerse al entrar (y en volver al salir). */
const FADE_S = 0.25;
/** Lo `flat` sobre el suelo del solar: por encima de sus baldosas, por debajo de cultivos y sombras. */
const FLAT_OVER_FLOOR = 0.01;

/** Capas fijas: el suelo y el tejado. Muros, fachada y muebles se ordenan por la Y desde la que se alzan. */
export type HouseDepths = Readonly<{ floor: number; roof: number }>;

export type HouseView = {
  /** Sombras de todos los solares en su etapa actual; shadows.ts las lee en cada repintado. */
  readonly casters: readonly ShadowCaster[];
  onSnapshot(frame: Readonly<SnapshotFrame>, repaintShadows: () => void): void;
  /** Hace temblar el solar que contiene `tile` (un golpe que no lo termina). */
  shake(tile: number): void;
  update(deltaMs: number): void;
};

/** Opacidad de un sprite según su lado (1 fuera, −1 dentro, 0 siempre) y la opacidad de lo de fuera. */
function opacity(side: number, outsideAlpha: number): number {
  return side > 0 ? outsideAlpha : side < 0 ? 1 - outsideAlpha : 1;
}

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
  /**
   * Por solar y sprite: 1 si es tejado o fachada (se ve fuera), −1 si es interior (se ve dentro), 0 si siempre;
   * y la opacidad de lo de fuera, actual y buscada (0 = jugador dentro). Lo de dentro lleva la contraria.
   */
  const outside: Int8Array[] = pools.map((pool) => new Int8Array(pool.length));
  const alpha = new Float32Array(n).fill(1);
  const want = new Float32Array(n).fill(1);
  let shaking = -1;
  let left = 0;

  const place = (k: number, stage: number): void => {
    const pool = pools[k] ?? [];
    const xs = baseX[k] ?? [];
    const out = outside[k] ?? new Int8Array(0);
    const pieces = sitePieces(k, stage);
    const bases = siteSortBases(k, stage, opaqueBottom);
    for (let j = 0; j < pool.length; j++) {
      const s = pool[j];
      const p = pieces[j];
      if (s === undefined) continue;
      if (p === undefined) {
        s.setVisible(false);
        out[j] = 0;
        continue;
      }
      xs[j] = p.x;
      out[j] = OUTSIDE_LAYERS.includes(p.layer) ? 1 : INNER_LAYERS.includes(p.layer) ? -1 : 0;
      // Lo `flat` (suelo del interior donde estaban los muros) va justo sobre el suelo del solar.
      const depth =
        p.layer === 'roof'
          ? depths.roof
          : p.flat
            ? depths.floor + FLAT_OVER_FLOOR
            : p.layer === 'floor'
              ? depths.floor
              : ySort(bases[j] ?? 0);
      s.setFrame(p.frame).setPosition(p.x, p.y).setFlipX(p.flipX).setDepth(depth).setVisible(true);
      s.setAlpha(opacity(out[j] ?? 0, alpha[k] ?? 1));
    }
  };
  const fade = (deltaMs: number): void => {
    const step = deltaMs / 1000 / FADE_S;
    for (let k = 0; k < n; k++) {
      const a = alpha[k] ?? 1;
      const to = want[k] ?? 1;
      if (a === to) continue;
      const next = a < to ? Math.min(to, a + step) : Math.max(to, a - step);
      alpha[k] = next;
      const pool = pools[k] ?? [];
      const out = outside[k];
      if (out === undefined) continue;
      for (let j = 0; j < pool.length; j++) {
        const side = out[j] ?? 0;
        if (side !== 0) pool[j]?.setAlpha(opacity(side, next));
      }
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
      for (let k = 0; k < n; k++) want[k] = frame.sites.inside === k ? 0 : 1;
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
      fade(deltaMs);
      if (shaking < 0) return;
      left -= deltaMs / 1000;
      if (left <= 0) return stop();
      const k = left / SHAKE_S;
      const dx = Math.round(Math.sin((1 - k) * SHAKE_TURNS * 2 * Math.PI) * SHAKE_PX * k * 2) / 2;
      const pool = pools[shaking] ?? [];
      const xs = baseX[shaking] ?? [];
      // El suelo (y lo `flat`) no tiembla: solo lo que se alza.
      for (let j = 0; j < pool.length; j++) {
        const s = pool[j];
        if (s?.visible === true && s.depth > depths.floor + FLAT_OVER_FLOOR) s.setX(Math.round((xs[j] ?? 0) + dx));
      }
    },
  };
}
