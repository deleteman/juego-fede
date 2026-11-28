// Pilas de cadáveres (3.2b): un sprite por casilla con cadáveres, que crece con la pila (uno, unos pocos, el montón
// que ya choca), ordenado por Y y con su sombra. Solo lee `frame.corpses`; cuándo choca lo decide la sim.
// Las imágenes salen de un pool: se crean la primera vez que hacen falta y se reciclan al limpiarse una pila.
import type { Content } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import { ySortFrame } from './depth';
import { spriteShadowKey, SHADOW_ALPHA } from './shadows';
import { frameOf, opaqueBottom, SHEET_KEY } from './sheet';

export type CorpseView = { update(frame: Readonly<SnapshotFrame>): void };

/** Etapa del dibujo (0–2) de una pila de `count` cadáveres, o −1 si no hay: el montón solo desde `blockAt`. */
export function corpseStage(count: number, blockAt: number): number {
  if (count <= 0) return -1;
  if (count >= blockAt) return 2;
  return count === 1 ? 0 : 1;
}

/** Hash estable del tile: decide si la pila se dibuja volteada (que no se repita igual en rejilla). */
function flipped(i: number): boolean {
  let h = Math.imul(i + 1, 0x9e3779b1);
  h ^= h >>> 15;
  return (Math.imul(h, 0x85ebca77) >>> 0) % 2 === 1;
}

type Slot = { body: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image };

export function createCorpseView(scene: Phaser.Scene, content: Content, shadowDepth: number): CorpseView {
  const { width, height } = content.terrain;
  const frames = content.render.corpses.map(frameOf);
  const shadows = frames.map((f) => spriteShadowKey(scene, f));
  const blockAt = content.corpses.blockAt;
  /** Etapa dibujada por tile (−1 = nada) y su slot del pool (−1 = ninguno). */
  const drawn = new Int8Array(width * height).fill(-1);
  const slotOf = new Int32Array(width * height).fill(-1);
  const slots: Slot[] = [];
  const free: number[] = [];

  const take = (): number => {
    const k = free.pop();
    if (k !== undefined) return k;
    const body = scene.add.image(0, 0, SHEET_KEY, frames[0]).setOrigin(0, 0);
    const shadow = scene.add
      .image(0, 0, shadows[0] ?? '')
      .setOrigin(0.5, 0)
      .setAlpha(SHADOW_ALPHA);
    shadow.setDepth(shadowDepth);
    slots.push({ body, shadow });
    return slots.length - 1;
  };

  return {
    update(frame) {
      for (let i = 0; i < width * height; i++) {
        const stage = corpseStage(frame.corpses[i] ?? 0, blockAt);
        if (stage === drawn[i]) continue;
        drawn[i] = stage;
        let k = slotOf[i] ?? -1;
        if (stage < 0) {
          if (k >= 0) {
            const s = slots[k];
            s?.body.setVisible(false);
            s?.shadow.setVisible(false);
            free.push(k);
            slotOf[i] = -1;
          }
          continue;
        }
        if (k < 0) {
          k = take();
          slotOf[i] = k;
        }
        const s = slots[k];
        if (s === undefined) continue;
        const f = frames[stage] ?? 0;
        const x = (i % width) * TILE;
        const y = Math.floor(i / width) * TILE;
        const flip = flipped(i);
        s.body.setFrame(f).setPosition(x, y).setFlipX(flip).setDepth(ySortFrame(y, f)).setVisible(true);
        // La sombra cuelga de la base del dibujo (su última fila opaca), como la de los agentes.
        s.shadow
          .setTexture(shadows[stage] ?? '')
          .setPosition(x + TILE / 2, y + opaqueBottom(f) + 1)
          .setFlipX(flip)
          .setVisible(true);
      }
    },
  };
}
