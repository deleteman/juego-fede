// HUD: día, estación y hora; clima; monedas; mochila; última línea de la Crónica. Solo lee el snapshot.
import { CONTENT } from '@barbecho/content';
import type { SnapshotFrame } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, type App } from '../app';
import { frameOf, SHEET_KEY } from '../render/sheet';
import { createBackpackSlots, fillBackpackSlots } from './backpack-slots';
import { hudText } from './hud-text';

/** Ranuras de la mochila de content: cada objeto ocupa una por cada `stackSize` unidades. */
const BACKPACK = Object.values(CONTENT.stores).find((s) => s.role === 'carried');
const SLOTS = BACKPACK?.role === 'carried' ? BACKPACK.slots : 8;
const STACK = BACKPACK?.role === 'carried' ? BACKPACK.stackSize : 1;
const SLOT = 18;
const FEED_MS = 6000;
const TEXT = { fontFamily: 'monospace', fontSize: '8px', color: '#efe6d8' } as const;
const SHADOW = '#00000099';

/** Icono por índice + 1 en los ids ordenados de content.items (lo que lleva el snapshot). */
const ITEM_FRAMES = [
  0,
  ...Object.keys(CONTENT.items)
    .sort()
    .map((id) => frameOf(CONTENT.render.items[id] ?? 'custom:tilled')),
];

export type Hud = { update(frame: Readonly<SnapshotFrame>, now: number): void };

export function createHud(scene: Phaser.Scene, app: App): Hud {
  const right = BASE_WIDTH - 4;
  const clock = scene.add
    .text(right, 4, '', { ...TEXT, backgroundColor: SHADOW })
    .setOrigin(1, 0)
    .setPadding(2, 1);
  const weather = scene.add
    .text(right, 16, '', { ...TEXT, backgroundColor: SHADOW })
    .setOrigin(1, 0)
    .setPadding(2, 1);
  const coins = scene.add
    .text(right, 28, '', { ...TEXT, backgroundColor: SHADOW })
    .setOrigin(1, 0)
    .setPadding(2, 1);
  const coinIcon = scene.add.sprite(0, 33, SHEET_KEY, frameOf(CONTENT.render.coin)).setScale(0.75);
  const feed = scene.add
    .text(BASE_WIDTH / 2, BASE_HEIGHT - 34, '', { ...TEXT, backgroundColor: SHADOW, align: 'center' })
    .setOrigin(0.5, 1)
    .setPadding(3, 2)
    .setWordWrapWidth(230) // 125–355: no llega al selector de arma de la derecha
    .setVisible(false);

  const x0 = BASE_WIDTH / 2 - (SLOTS * SLOT) / 2 + SLOT / 2;
  const y = BASE_HEIGHT - 14;
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const x = x0 + i * SLOT;
    return {
      bg: scene.add.rectangle(x, y, 16, 16, 0x000000, 0.35),
      icon: scene.add.sprite(x, y, SHEET_KEY, 0).setVisible(false),
      qty: scene.add.text(x + 8, y + 8, '', { ...TEXT, fontSize: '6px' }).setOrigin(1, 1),
      fresh: scene.add
        .rectangle(x - 8, y + 9, 16, 1, 0x3fb862)
        .setOrigin(0, 0.5)
        .setVisible(false),
    };
  });
  const bp = createBackpackSlots(SLOTS);
  let feedVersion = -1;
  let drawnTick = -1;

  return {
    update(frame, now) {
      const last = app.feed.last;
      if (last.version !== feedVersion) {
        feedVersion = last.version;
        feed.setText(last.line).setVisible(last.line !== '');
      }
      // Con el modo montar abierto, la franja de piezas ocupa su sitio: sube por encima de ella.
      feed.setY(app.build.open ? BASE_HEIGHT - 66 : BASE_HEIGHT - 34);
      if (feed.visible) feed.setAlpha(Math.max(0, Math.min(1, (FEED_MS - (now - last.at)) / 1000)));
      // Textos y mochila solo cambian con un snapshot nuevo (10 Hz), no en cada frame.
      if (frame.tick === drawnTick) return;
      drawnTick = frame.tick;

      const h = hudText(frame, CONTENT, app.t);
      clock.setText(h.clock);
      weather.setText(h.weather);
      coins.setText(h.coins);
      coinIcon.setX(right - coins.width - 6);

      fillBackpackSlots(frame, STACK, bp);
      for (let i = 0; i < SLOTS; i++) {
        const s = slots[i];
        if (s === undefined) continue;
        const used = i < bp.count;
        s.icon.setVisible(used);
        s.fresh.setVisible(used);
        if (!used) {
          s.qty.setText('');
          continue;
        }
        s.icon.setFrame(ITEM_FRAMES[bp.item[i] ?? 0] ?? 0);
        s.qty.setText(String(bp.qty[i] ?? 0));
        const fresh = (bp.fresh[i] ?? 0) / 255;
        s.fresh.setSize(Math.max(1, Math.round(16 * fresh)), 1);
        s.fresh.setFillStyle(fresh > 0.5 ? 0x3fb862 : fresh > 0.2 ? 0xf2c53d : 0xd9502b);
      }
    },
  };
}
