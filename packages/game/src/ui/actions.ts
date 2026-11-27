// Botón contextual (y tecla E) y menús: pregunta a la sim a qué se engancha el verbo según hacia dónde mira
// el jugador (`aimTarget`, con el enganche del frame anterior) y
// despacha el comando o abre el menú. Al caer la noche abre el menú del atardecer. Con un arma a distancia,
// mantener el botón y arrastrar apunta (`app.aim`) y soltar lanza. Sin reglas de juego.
import { CONTENT, HANDS } from '@barbecho/content';
import {
  aimTarget,
  CONTEXT,
  createAimLock,
  createContextAction,
  siteNeed,
  SNAP_FLAG,
  type ContextAction,
} from '@barbecho/sim';
import type * as Phaser from 'phaser';
import type { App } from '../app';
import { updateFacing } from '../input/facing';
import { aimPoint } from '../input/gestures';
import type { Vec } from '../input/stick';
import { createAttackCue, CUE } from './attack-cue';
import { carried } from './cost';
import { createCostChip, ON_DARK } from './cost-chip';
import { cropState, cropStateSig } from './crop-state';
import { buildMenu, type OpenMenu } from './menu-model';
import { createMenuView } from './menu-view';
import { weaponIcon, type WeaponChip } from './weapon-chip';

/** Distancia mínima en px base entre la etiqueta del botón y el borde de la pantalla. */
const LABEL_MARGIN = 4;

export type ButtonSpot = { readonly x: number; readonly y: number; readonly r: number };

/** Fondo de la etiqueta en los verbos críticos (por modo de CUE); el resto, el oscuro de siempre. */
const CRITICAL_LABEL: Readonly<Record<number, string>> = { [CUE.attack]: '#a32a1a', [CUE.struggle]: '#a8650f' };
const LABEL_KEY: Partial<Record<ContextAction['kind'], string>> = {
  [CONTEXT.till]: 'ui.action.till',
  [CONTEXT.plant]: 'ui.action.plant',
  [CONTEXT.water]: 'ui.action.water',
  [CONTEXT.harvest]: 'ui.action.harvest',
  [CONTEXT.pickup]: 'ui.action.pickup',
  [CONTEXT.sleep]: 'ui.action.sleep',
  [CONTEXT.lime]: 'ui.action.lime',
  [CONTEXT.ignite]: 'ui.action.ignite',
  [CONTEXT.choose]: 'ui.action.choose',
  [CONTEXT.attack]: 'ui.action.attack',
  [CONTEXT.struggle]: 'ui.action.struggle',
  [CONTEXT.chop]: 'ui.action.chop',
  [CONTEXT.build]: 'ui.action.build',
};

export type Actions = {
  /** true si hay un menú abierto: el joystick no mueve y los toques van al menú. */
  readonly blocking: boolean;
  /** Toque `id` en pantalla base; true si lo consumió el botón o un menú. */
  down(x: number, y: number, id: number): boolean;
  move(x: number, y: number, id: number): void;
  up(id: number): void;
  /** Tecla E: lo mismo que el botón; con un menú abierto, lo cierra. */
  press(): void;
  close(): void;
  /** Tecla T: lanza el arma a distancia elegida hacia delante, a todo su alcance. */
  throwAhead(): void;
  /** Toque para soltarse de un agarrón desde cualquier punto de la pantalla: forcejea y da el fogonazo. */
  struggle(): void;
  update(intent: Readonly<Vec>): void;
};

export function createActions(scene: Phaser.Scene, app: App, spot: ButtonSpot, chip: WeaponChip): Actions {
  const button = scene.add.circle(spot.x, spot.y, spot.r, 0xffffff, 0.15);
  const label = scene.add
    .text(spot.x, spot.y - spot.r - 3, '', {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: '#efe6d8',
      backgroundColor: '#00000099',
    })
    .setOrigin(0.5, 1)
    .setPadding(2, 1)
    .setDepth(1); // sobre el aro que late del modo golpe
  // «Levantar · 🪵 2/6»: lo que pide aún la etapa de la obra, dentro del fondo de la etiqueta.
  const costChip = createCostChip(scene, ON_DARK);
  costChip.setDepth(2);
  const cue = createAttackCue(scene, spot);
  const handsIcon = weaponIcon(HANDS);
  const menu = createMenuView(scene);
  const facing: Vec = { x: 0, y: 1 };
  const lock = createAimLock();
  const action = createContextAction();
  let open: OpenMenu | null = null;
  let menuTick = -1;
  let wasNight: boolean | null = null;
  let shownKind = -1;
  let shownPlace = '';
  let shownSig = -1;
  let shownCost = -1;
  /** Dedo que mantiene el botón con un arma a distancia: al soltar, lanza si apuntó o actúa si no. */
  let held: number | null = null;

  const refresh = (): void => {
    if (open === null) return;
    const frame = app.client.latest();
    menuTick = frame.tick;
    menu.show(buildMenu(open, frame, CONTENT, app.t));
  };
  // Marca para el smoke (tests/smoke): qué menú hay abierto; solo se escribe al abrir o cerrar.
  const mark = (kind: string): void => {
    document.body.dataset['menu'] = kind;
  };
  const show = (m: OpenMenu): void => {
    open = m;
    mark(m.kind === 'place' ? m.place.id : m.kind);
    refresh();
  };
  const close = (): void => {
    open = null;
    mark('');
    menu.hide();
  };

  const act = (): void => {
    const { kind, x, y, place } = action;
    const tool = chip.weapon;
    switch (kind) {
      case CONTEXT.till:
        return app.client.send({ type: 'till', x, y, tool });
      case CONTEXT.water:
        return app.client.send({ type: 'water', x, y, tool });
      case CONTEXT.harvest:
        return app.client.send({ type: 'harvest', x, y, tool });
      case CONTEXT.pickup:
        return app.client.send({ type: 'pickup', x, y, tool });
      case CONTEXT.lime:
        return app.client.send({ type: 'lime', x, y, tool });
      case CONTEXT.ignite:
        return app.client.send({ type: 'ignite', x, y, tool });
      case CONTEXT.chop:
        return app.client.send({ type: 'chop', x, y, tool });
      case CONTEXT.build:
        return app.client.send({ type: 'build', x, y, tool });
      case CONTEXT.choose:
        return show({ kind: 'choose', x, y, choices: action.choices, tool });
      case CONTEXT.plant:
        return show({ kind: 'plant', x, y, tool });
      case CONTEXT.sleep:
        return show({ kind: 'dusk' });
      case CONTEXT.attack:
        cue.hit();
        return app.client.send({ type: 'attack', weapon: chip.weapon, x, y });
      case CONTEXT.struggle:
        cue.hit();
        return app.client.send({ type: 'struggle' });
      case CONTEXT.open:
        if (place !== null) show({ kind: 'place', place });
        return;
      default:
        return;
    }
  };

  const pick = (index: number): void => {
    if (open === null) return;
    const row = buildMenu(open, app.client.latest(), CONTENT, app.t).rows[index];
    if (row === undefined) return;
    if (row.command !== null) app.client.send(row.command);
    if (row.close) close();
  };

  /** Alcance del arma elegida si se lanza o se dispara; 0 si es cuerpo a cuerpo. */
  const throwReach = (): number => {
    const w = CONTENT.weapons[chip.weapon];
    return w === undefined || w.delivery === 'melee' ? 0 : w.reachTiles;
  };
  const throwAt = (x: number, y: number): void => {
    app.client.send({ type: 'throw', weapon: chip.weapon, x, y });
  };

  return {
    get blocking() {
      return open !== null;
    },
    down(x, y, id) {
      if (open !== null) {
        const hit = menu.hit(x, y);
        if (hit.kind === 'row') pick(hit.index);
        else if (hit.kind === 'close' || hit.kind === 'outside') close();
        return true;
      }
      if (Math.hypot(x - spot.x, y - spot.y) > spot.r) return false;
      button.setFillStyle(0xffffff, 0.35);
      if (throwReach() > 0 && action.kind !== CONTEXT.struggle) held = id;
      else act();
      return true;
    },
    move(x, y, id) {
      if (id !== held) return;
      const frame = app.client.latest();
      app.aim.active = aimPoint(frame.playerX, frame.playerY, x - spot.x, y - spot.y, throwReach(), app.aim);
    },
    up(id) {
      button.setFillStyle(0xffffff, 0.15);
      if (id !== held) return;
      held = null;
      if (app.aim.active) throwAt(app.aim.x, app.aim.y);
      else act();
      app.aim.active = false;
    },
    press() {
      if (open !== null) close();
      else act();
    },
    close,
    struggle() {
      cue.hit();
      app.client.send({ type: 'struggle' });
    },
    throwAhead() {
      const reach = throwReach();
      if (reach === 0 || open !== null) return;
      const frame = app.client.latest();
      const len = Math.hypot(facing.x, facing.y) || 1;
      throwAt(frame.playerX + (facing.x / len) * reach, frame.playerY + (facing.y / len) * reach);
    },
    update(intent) {
      const frame = app.client.latest();
      if (open === null) updateFacing(intent, facing);
      aimTarget(frame, CONTENT, facing.x, facing.y, lock, action, chip.weapon);

      const target = app.target;
      const anywhere =
        action.kind === CONTEXT.none || action.kind === CONTEXT.sleep || action.kind === CONTEXT.struggle;
      const agent = action.kind === CONTEXT.attack;
      target.visible = !anywhere;
      target.agent = agent;
      target.x = agent ? action.x : action.x + 0.5;
      target.y = agent ? action.y : action.y + 0.5;
      target.fx = facing.x;
      target.fy = facing.y;

      // La etiqueta solo se reescribe cuando cambia lo que haría el botón o lo que se lee del tile.
      const placeId = action.place?.id ?? '';
      const onFarm = action.place === null && !anywhere && !agent;
      const ti = action.y * frame.width + action.x;
      const crop = onFarm ? (frame.farmCrop[ti] ?? 0) : 0;
      const flags = onFarm ? (frame.farmFlags[ti] ?? 0) : 0;
      const sig = cropStateSig(crop, flags);
      const need = action.kind === CONTEXT.build ? siteNeed(frame, CONTENT, action.x, action.y) : null;
      const have = need === null ? 0 : carried(frame, CONTENT, need.item);
      const costSig = need === null ? -1 : have * 1024 + need.need;
      if (action.kind !== shownKind || placeId !== shownPlace || sig !== shownSig || costSig !== shownCost) {
        shownKind = action.kind;
        shownPlace = placeId;
        shownSig = sig;
        shownCost = costSig;
        const key = action.place === null ? LABEL_KEY[action.kind] : placeNameKey(action.place.kind, placeId);
        const state = sig === 0 ? '' : cropState(crop, flags, CONTENT, app.t);
        const text = key === undefined ? '' : app.t(key);
        costChip.set(need === null ? null : { item: need.item, have, need: need.need });
        const withCost = need === null ? text : app.t('ui.action.with-cost', { action: text });
        label
          // Con chip, más alto: el icono (16 px) cabe dentro del fondo oscuro.
          .setPadding(2, need === null ? 1 : 3, costChip.width === 0 ? 2 : costChip.width + 4, need === null ? 1 : 3)
          .setText(state === '' ? withCost : app.t('ui.action.with-state', { action: withCost, state }))
          .setVisible(key !== undefined);
        // Centrada sobre el botón, pero sin salirse de la pantalla: el botón está pegado al borde.
        const half = label.width / 2;
        label.x = Math.max(LABEL_MARGIN + half, Math.min(spot.x, scene.scale.width - LABEL_MARGIN - half));
        costChip.place(label.x + half - 2 - costChip.width, label.y - label.height / 2);
        costChip.setVisible(key !== undefined);
        button.setAlpha(action.kind === CONTEXT.none ? 0.4 : 1);
        // Verbos críticos con color propio: golpear en rojo, soltarse en ámbar.
        const mode =
          action.kind === CONTEXT.attack ? CUE.attack : action.kind === CONTEXT.struggle ? CUE.struggle : CUE.none;
        cue.set(mode);
        label
          .setBackgroundColor(CRITICAL_LABEL[mode] ?? '#00000099')
          .setColor(mode === CUE.none ? '#efe6d8' : '#ffffff');
      }
      cue.update(scene.game.loop.delta, action.kind === CONTEXT.struggle ? handsIcon : chip.icon);

      // Al caer la noche (y no al cargar ya de noche): el menú del atardecer.
      const sleeping = (frame.flags & SNAP_FLAG.sleeping) !== 0;
      const night = (frame.flags & SNAP_FLAG.night) !== 0;
      if (wasNight === false && night && !sleeping && open === null) show({ kind: 'dusk' });
      if (frame.tick !== 0) wasNight = night;
      if (sleeping && open?.kind === 'dusk') close();
      if (open !== null && frame.tick !== menuTick) refresh();
    },
  };
}

function placeNameKey(kind: 'store' | 'station' | 'vendor', id: string): string | undefined {
  if (kind === 'store') return CONTENT.stores[id]?.nameKey;
  if (kind === 'station') return CONTENT.stations[id]?.nameKey;
  return CONTENT.vendors[id]?.nameKey;
}
