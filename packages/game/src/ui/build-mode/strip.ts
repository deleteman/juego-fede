// Franja de abajo del modo montar: la fila de las piezas (icono en su ranura, la elegida resaltada) o, con una pieza
// colocada seleccionada, Probar · Rearmar · Retirar. Encima, una línea de ayuda o el último aviso (un rechazo de la
// sim, un foco que alumbra su fotocélula). Pool fijo: nada se crea al cambiar. Solo dibuja y dice qué hay bajo un toque.
import { CONTENT } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../../app';
import { componentFrame } from '../../render/trap-view';
import { frameOf, SHEET_KEY } from '../../render/sheet';
import { ACTION_BIT } from './card-model';
import { NODE_ACTIONS, type NodeAction } from './model';

const SLOT = 18;
const GAP = 3;
/** Encima de la barra de la mochila (que sigue a la vista: ahí se ve qué queda para la siguiente pieza). */
const Y = BASE_HEIGHT - 36;
const PICKED = 0xffd25a;
/** Borde derecho libre: a partir de aquí empiezan el selector de arma y el botón contextual. */
const RIGHT_EDGE = 354;
const ACTION_W = 64;
const DEPTH = 15;
const TEXT = { fontFamily: 'monospace', fontSize: '8px', color: '#efe6d8' } as const;
/** Lo que dura un aviso antes de volver a la ayuda, en ms. */
const NOTICE_MS = 3500;

export type StripHit =
  { kind: 'piece'; id: string } | { kind: 'action'; action: NodeAction } | { kind: 'strip' } | null;

export type Strip = {
  /**
   * `selected`: pieza elegida; `actions`: bits (ACTION_BIT) de las acciones de la pieza colocada seleccionada, o 0
   * para la paleta; `hint`: texto de ayuda.
   */
  show(selected: string | null, actions: number, hint: string, now: number): void;
  hide(): void;
  notice(text: string, now: number): void;
  hit(x: number, y: number): StripHit;
};

export function createStrip(scene: Phaser.Scene, labels: Readonly<Record<NodeAction, string>>): Strip {
  // En el orden de `render.components`: sensores, lógica, actuadores y la batería.
  const ids = Object.keys(CONTENT.render.components);
  const width = ids.length * (SLOT + GAP) - GAP;
  // Centrada, salvo que el selector de arma (a la izquierda del botón contextual) tape su extremo derecho.
  const x0 = Math.min(Math.round((BASE_WIDTH - width) / 2), RIGHT_EDGE - width);
  const back = scene.add.rectangle(x0 - 3, Y - SLOT / 2 - 3, width + 6, SLOT + 6, 0x000000, 0.8).setOrigin(0, 0);
  const slotFrame = frameOf(CONTENT.render.ui.slot);
  const slots = ids.map((id, i) => {
    const x = x0 + i * (SLOT + GAP) + SLOT / 2;
    return {
      id,
      x,
      bg: scene.add.image(x, Y, SHEET_KEY, slotFrame),
      icon: scene.add.image(x, Y, SHEET_KEY, componentFrame(id)),
    };
  });
  const picked = scene.add.rectangle(0, Y, SLOT + 2, SLOT + 2).setStrokeStyle(1, PICKED, 1);
  const actions = NODE_ACTIONS.map((action) => {
    const x = 0; // lo fija layout() al seleccionar una pieza
    return {
      action,
      x,
      bg: scene.add.rectangle(x, Y - SLOT / 2, ACTION_W, SLOT, 0x3d2516, 0.95).setOrigin(0, 0),
      label: scene.add.text(x + ACTION_W / 2, Y, labels[action], TEXT).setOrigin(0.5, 0.5),
    };
  });
  const line = scene.add
    // Centrada sobre la franja y sin pasar de su borde derecho: el selector de arma no la tapa.
    .text(x0 + width / 2, Y - SLOT / 2 - 5, '', { ...TEXT, backgroundColor: '#00000099', align: 'center' })
    .setOrigin(0.5, 1)
    .setPadding(3, 1)
    .setWordWrapWidth(width);
  const all: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text)[] = [
    back,
    line,
    picked,
  ];
  for (const s of slots) all.push(s.bg, s.icon);
  for (const a of actions) all.push(a.bg, a.label);
  for (const o of all) o.setDepth(DEPTH).setVisible(false);
  let visible = false;
  /** Bits de las acciones a la vista (0: la paleta). */
  let shownActions = -1;
  let noticeText = '';
  let noticeAt = -Infinity;
  let lineText = '';

  /** Centra sobre la franja solo las acciones que sirven; las demás se ocultan. */
  const layout = (bits: number): void => {
    let n = 0;
    for (const a of actions) if ((bits & ACTION_BIT[a.action]) !== 0) n++;
    let x = Math.round(x0 + (width - n * (ACTION_W + 4) + 4) / 2);
    for (const a of actions) {
      const on = (bits & ACTION_BIT[a.action]) !== 0;
      a.bg.setVisible(on);
      a.label.setVisible(on);
      if (!on) continue;
      a.x = x;
      a.bg.setX(x);
      a.label.setX(x + ACTION_W / 2);
      x += ACTION_W + 4;
    }
  };

  const setLine = (text: string): void => {
    if (text === lineText) return;
    lineText = text;
    line.setText(text).setVisible(text !== '');
  };

  return {
    show(selected, actionBits, hint, now) {
      visible = true;
      const withActions = actionBits !== 0;
      if (actionBits !== shownActions) {
        shownActions = actionBits;
        layout(actionBits);
      }
      back.setVisible(true);
      for (const s of slots) {
        const on = s.id === selected;
        s.bg.setVisible(!withActions).setAlpha(on ? 1 : 0.55);
        s.icon.setVisible(!withActions);
        if (on) picked.setX(s.x);
      }
      picked.setVisible(!withActions && selected !== null);
      line.setVisible(lineText !== '');
      setLine(now - noticeAt < NOTICE_MS ? noticeText : hint);
    },
    hide() {
      visible = false;
      shownActions = -1;
      for (const o of all) o.setVisible(false);
    },
    notice(text, now) {
      noticeText = text;
      noticeAt = now;
    },
    hit(x, y) {
      if (!visible || Math.abs(y - Y) > SLOT / 2 + 3) return null;
      if (shownActions > 0) {
        for (const a of actions) {
          if (a.bg.visible && x >= a.x && x <= a.x + ACTION_W) return { kind: 'action', action: a.action };
        }
      } else {
        for (const s of slots) if (Math.abs(x - s.x) <= (SLOT + GAP) / 2) return { kind: 'piece', id: s.id };
      }
      return x >= x0 - 3 && x <= x0 + width + 3 ? { kind: 'strip' } : null;
    },
  };
}
