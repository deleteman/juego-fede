// Modo montar (3.3a2b): reparte los toques entre la franja de piezas, el menú de puerto y las casillas del mundo, y
// despacha los comandos de trampa que salen del modelo. No pausa la sim. Un toque fuera de la franja que no cae en
// una casilla a tu alcance ni en una pieza colocada no es suyo: la escena lo da al joystick. Sin reglas de juego.
import { CONTENT } from '@barbecho/content';
import { inTrapReach, type Command } from '@barbecho/sim';
import type * as Phaser from 'phaser';
import { SCENES, TILE, type App } from '../../app';
import type { MenuModel } from '../menu-model';
import { createMenuView } from '../menu-view';
import {
  choosePort,
  dragTile,
  lightsOwnCell,
  nodeAction,
  nodeAt,
  NO_NODE,
  pickPiece,
  pressTile,
  releaseTile,
  rowOf,
  toggleBuild,
  type BuildState,
} from './model';
import { createStrip } from './strip';

export type BuildMode = {
  readonly open: boolean;
  toggle(): void;
  /** Toque `id` en pantalla base; true si es del modo (con el modo cerrado, nunca). */
  down(x: number, y: number, id: number): boolean;
  move(x: number, y: number, id: number): void;
  up(id: number): void;
  update(now: number): void;
};

/** «Fotocélula · Toca una casilla…»: el nombre de la pieza elegida o seleccionada delante de la ayuda. */
function hintText(s: BuildState, app: App): string {
  const hint = app.t(hintKey(s));
  const f = app.client.latest();
  const row = s.node === NO_NODE ? -1 : rowOf(f, s.node);
  const id = row >= 0 ? CONTENT.componentOrder[f.traps.kind[row] ?? 0] : s.piece;
  const def = id === null || id === undefined ? undefined : CONTENT.components[id];
  if (def === undefined) return hint;
  const name = app.t(def.nameKey);
  return app.t('ui.build.named', { name: name.charAt(0).toUpperCase() + name.slice(1), hint });
}

function hintKey(s: BuildState): string {
  if (s.node !== NO_NODE) return 'ui.build.hint.node';
  if (s.tripPending) return 'ui.build.hint.tripwire-end';
  if (s.piece === 'tripwire') return 'ui.build.hint.tripwire';
  return s.piece === null ? 'ui.build.hint.pick' : 'ui.build.hint.place';
}

export function createBuildMode(scene: Phaser.Scene, app: App): BuildMode {
  const s = app.build;
  const t = app.t;
  const strip = createStrip(scene, {
    test: t('ui.build.test'),
    rearm: t('ui.build.rearm'),
    remove: t('ui.build.remove'),
  });
  const menu = createMenuView(scene);
  let pointer: number | null = null;
  let noticeVersion = app.buildNotice.version;
  const tile = { x: 0, y: 0 };

  const toTile = (x: number, y: number): void => {
    const p = scene.scene.get(SCENES.world).cameras.main.getWorldPoint(x, y);
    tile.x = Math.floor(p.x / TILE);
    tile.y = Math.floor(p.y / TILE);
  };
  const send = (c: Command | null): void => {
    if (c === null) return;
    if (c.type === 'trapWire' && lightsOwnCell(app.client.latest(), CONTENT, c.from, c.to)) {
      strip.notice(t('ui.build.warn.self-light'), performance.now());
    }
    app.client.send(c);
  };
  const portMenu = (): MenuModel => ({
    title: t('ui.build.port.title'),
    columns: null,
    rows: (s.port?.ports ?? []).map((p) => ({
      label: t(`ui.build.port.${p}`),
      column: 0,
      command: null,
      close: true, // la fila se pulsa; el comando lo arma choosePort
      costs: [],
    })),
  });
  const mark = (): void => {
    document.body.dataset['build'] = s.open ? (s.piece ?? (s.node === NO_NODE ? 'open' : 'node')) : '';
  };

  return {
    get open() {
      return s.open;
    },
    toggle() {
      toggleBuild(s);
      pointer = null;
      menu.hide();
      if (!s.open) strip.hide();
      mark();
    },
    down(x, y, id) {
      if (!s.open) return false;
      if (s.port !== null) {
        const hit = menu.hit(x, y);
        if (hit.kind === 'row') send(choosePort(s, hit.index));
        else if (hit.kind === 'close' || hit.kind === 'outside') s.port = null;
        if (s.port === null) menu.hide();
        return true;
      }
      const hit = strip.hit(x, y);
      if (hit !== null) {
        if (hit.kind === 'piece') {
          const f = app.client.latest();
          pickPiece(s, hit.id, Math.floor(f.playerX + app.target.fx), Math.floor(f.playerY + app.target.fy));
        } else if (hit.kind === 'action') send(nodeAction(s, hit.action));
        mark();
        return true;
      }
      if (pointer !== null) return false;
      toTile(x, y);
      const f = app.client.latest();
      const mine =
        s.tripPending ||
        nodeAt(f, tile.x, tile.y) !== NO_NODE ||
        inTrapReach(f.playerX, f.playerY, tile.x, tile.y, CONTENT.farm.reach);
      if (!mine) return false;
      pointer = id;
      pressTile(s, f, tile.x, tile.y);
      return true;
    },
    move(x, y, id) {
      if (id !== pointer) return;
      toTile(x, y);
      dragTile(s, tile.x, tile.y);
    },
    up(id) {
      if (id !== pointer) return;
      pointer = null;
      send(releaseTile(s, app.client.latest(), CONTENT));
      if (s.port !== null) menu.show(portMenu());
      mark();
    },
    update(now) {
      if (!s.open) return;
      if (app.buildNotice.version !== noticeVersion) {
        noticeVersion = app.buildNotice.version;
        strip.notice(app.buildNotice.text, now);
      }
      strip.show(s.piece, s.node !== NO_NODE, hintText(s, app), now);
    },
  };
}
