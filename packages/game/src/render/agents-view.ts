// Zombies con sprite propio de la hoja combinada, teñido por estado, y su silueta como sombra; el que arde lleva
// encima las llamas del fuego del suelo (misma hoja: no suma draw calls). Pool de
// MAX_AGENT_VIEWS imágenes creado al arrancar: por frame solo se mueven, se tiñen y se muestran u ocultan.
// La posición se interpola entre los dos últimos snapshots (agent-look.ts).
import { CONTENT } from '@barbecho/content';
import { MAX_AGENT_VIEWS, type SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { TILE } from '../app';
import { agentLook, createAgentLook } from './agent-look';
import { CULL_MARGIN_TILES, inView, type ViewRect } from './cull';
import { ySort } from './depth';
import { SHEET_KEY, frameOf } from './sheet';
import { spriteShadowKey, SHADOW_ALPHA } from './shadows';

const STAR = 0xffe08a;
/** Estrellitas del aturdido: dos que giran sobre la cabeza, un paso por tick. */
const STAR_R = 4;
const STAR_STEP = 0.9;
/** Fila de la coronilla en el sprite de pie (agent-sprites.ts). */
const CROWN = 3;
/** Ticks por pose de la llama (el fuego del suelo va a 110 ms): a 10 Hz, una pose por tick. */
const FLAME_TICKS = 1;
/** La llama sube medio tile sobre el cuerpo de pie; derribado, la tapa a ras de suelo. */
const FLAME_RISE = 6;
/** Cabeza del gritón y llama, justo delante de su cuerpo: menos que un píxel de la franja de orden por Y. */
const OVER_BODY = 1e-6;
const MARGIN_PX = CULL_MARGIN_TILES * TILE;

export type AgentsView = {
  /** `view`: lo que cae fuera (con margen) se oculta y no se calcula. */
  update(
    prev: Readonly<SnapshotFrame>,
    curr: Readonly<SnapshotFrame>,
    alpha: number,
    tick: number,
    view: ViewRect,
  ): void;
};

type Slot = {
  body: Phaser.GameObjects.Image;
  head: Phaser.GameObjects.Image;
  flame: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
};

/** `starsDepth`: las estrellitas del aturdido, sobre todo lo que se alza; los cuerpos se ordenan por Y. */
export function createAgentsView(scene: Phaser.Scene, starsDepth: number, shadowDepth: number): AgentsView {
  const art = CONTENT.render.zombie;
  const stand = frameOf(art.stand);
  const down = frameOf(art.down);
  const head = frameOf(art.gritonHead);
  const headDown = frameOf(art.gritonHeadDown);
  const flames = CONTENT.render.flames.map((f) => frameOf(f));
  const standShadow = spriteShadowKey(scene, stand);
  const downShadow = spriteShadowKey(scene, down);
  const slots: Slot[] = [];
  for (let i = 0; i < MAX_AGENT_VIEWS; i++) {
    slots.push({
      body: scene.add.image(0, 0, SHEET_KEY, stand).setOrigin(0, 0).setVisible(false),
      head: scene.add.image(0, 0, SHEET_KEY, head).setOrigin(0, 0).setVisible(false),
      flame: scene.add
        .image(0, 0, SHEET_KEY, flames[0] ?? stand)
        .setOrigin(0, 0)
        .setVisible(false),
      shadow: scene.add
        .image(0, 0, standShadow)
        .setOrigin(0.5, 0)
        .setAlpha(SHADOW_ALPHA)
        .setDepth(shadowDepth)
        .setVisible(false),
    });
  }
  // Solo las estrellitas: casi siempre vacío.
  const stars = scene.add.graphics().setDepth(starsDepth);
  const look = createAgentLook();
  /** Postura que tiene cada hueco (0 de pie, 1 derribado): el frame y la sombra solo se cambian al cambiar. */
  const posture = new Uint8Array(MAX_AGENT_VIEWS);
  let shown = 0;

  return {
    update(prev, curr, alpha, tick, view) {
      const n = curr.agents.count;
      stars.clear();
      for (let i = 0; i < n; i++) {
        const s = slots[i];
        if (s === undefined) break;
        agentLook(prev.agents, curr.agents, i, alpha, look);
        // La posición de la sim son los pies; el sprite tiene el origen arriba a la izquierda: medio tile a la
        // izquierda y uno arriba.
        const x = Math.round(look.x * TILE - TILE / 2);
        const y = Math.round(look.y * TILE - TILE);
        if (!inView(view, look.x * TILE, look.y * TILE, MARGIN_PX)) {
          hide(s);
          continue;
        }
        const p = look.down ? 1 : 0;
        if (posture[i] !== p) {
          posture[i] = p;
          s.body.setFrame(p === 1 ? down : stand);
          s.shadow.setTexture(p === 1 ? downShadow : standShadow);
          s.head.setFrame(p === 1 ? headDown : head);
        }
        s.body.setTint(look.tint).setPosition(x, y).setVisible(true);
        // Por la Y de los pies (origen arriba a la izquierda: un tile más abajo).
        const depth = ySort(y + TILE);
        if (s.body.depth !== depth) {
          s.body.setDepth(depth);
          s.head.setDepth(depth + OVER_BODY);
          s.flame.setDepth(depth + 2 * OVER_BODY);
        }
        s.shadow.setPosition(x + TILE / 2, y + TILE).setVisible(true);
        s.head.setVisible(look.griton);
        if (look.griton) s.head.setPosition(x, y);
        s.flame.setVisible(look.burning);
        if (look.burning) {
          // Cada zombie desfasado por su fila: dos que arden juntos no parpadean al unísono.
          const pose = Math.floor(tick / FLAME_TICKS + i) % flames.length;
          s.flame.setFrame(flames[pose] ?? stand).setPosition(x, y - (p === 1 ? 0 : FLAME_RISE));
        }
        if (look.stunned) drawStars(stars, x + TILE / 2, y + CROWN - 2, tick * STAR_STEP + i);
      }
      for (let i = n; i < shown; i++) {
        const s = slots[i];
        if (s === undefined) break;
        hide(s);
      }
      shown = n;
    },
  };
}

function hide(s: Slot): void {
  s.body.setVisible(false);
  s.head.setVisible(false);
  s.flame.setVisible(false);
  s.shadow.setVisible(false);
}

function drawStars(g: Phaser.GameObjects.Graphics, cx: number, cy: number, phase: number): void {
  g.fillStyle(STAR, 1);
  for (let k = 0; k < 2; k++) {
    const ang = phase + k * Math.PI;
    const sx = Math.round(cx + Math.cos(ang) * STAR_R);
    const sy = Math.round(cy + Math.sin(ang) * 1.5);
    g.fillRect(sx - 1, sy, 3, 1);
    g.fillRect(sx, sy - 1, 1, 3);
  }
}
