// Galería del kit (`?ui=gallery`, `&page=2` y `&page=3`; solo devTools): cada componente en cada estado, con los
// textos más largos de content, para revisar en capturas que nada se pisa ni se sale. La página 3 pinta las zonas
// con los márgenes seguros del dispositivo. No es UI de juego.
import { CONTENT, type Translate } from '@barbecho/content';
import type * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../../app';
import { frameOf } from '../../render/sheet';
import { createButton } from './comp/button';
import { createCard } from './comp/card';
import { createChip } from './comp/chip';
import { createListRow } from './comp/list-row';
import { createSlot } from './comp/slot';
import { createStrip } from './comp/strip';
import { createToasts } from './comp/toast';
import { box, fill, fixed, layoutRoot, type LayoutNode } from './layout';
import { ensurePanelTextures } from './panel-texture';
import { createLabel, createPanel, type Widget } from './prims';
import { stateStyle, UI_STATES } from './state';
import { SPACE } from './theme';
import { computeZones, TILED_ZONES, type Insets } from './zones';

const ITEMS = Object.keys(CONTENT.render.items);
const icon = (i: number): number => frameOf(CONTENT.render.items[ITEMS[i % ITEMS.length] ?? ''] ?? 'custom:tilled');

/** Monta la página pedida dentro de la parte segura de la pantalla. */
export function createGallery(scene: Phaser.Scene, t: Translate, page: number, insets: Insets): void {
  ensurePanelTextures(scene.textures);
  const widgets: Widget[] = [];
  const add = <W extends Widget>(w: W): W => {
    widgets.push(w);
    return w;
  };
  const row = (children: LayoutNode[], gap: number = SPACE.m): LayoutNode =>
    box({ dir: 'row', gap, align: 'start' }, children);
  const names = [
    t('component.pressure-plate.name'),
    t('recipe.refine-biodiesel.name'),
    t('station.unknown.name'),
    t('recipe.hammer-hinges.name'),
    t('component.lime-sprayer.name'),
  ];
  const sections: LayoutNode[] = [];

  if (page === 3) {
    const zones = computeZones(BASE_WIDTH, BASE_HEIGHT, insets);
    for (const name of TILED_ZONES) {
      const z = zones[name];
      const label = createLabel(scene, 'modal', name, { maxLines: 1 });
      const p = createPanel(scene, 'modal', 'dark', { w: fill(), h: fill() }, []);
      layoutRoot(p.node, z.x, z.y, z.w, z.h);
      layoutRoot(label.node, z.x + SPACE.m, z.y + SPACE.m, z.w - 2 * SPACE.m, z.h - 2 * SPACE.m);
      p.sync();
      label.sync();
      label.style(stateStyle('dark', 'normal'), 'note');
    }
    return;
  }
  if (page === 1) {
    const iconButtons = UI_STATES.map((st, i) => {
      const b = add(createButton(scene, 'modal', { frame: icon(i) }));
      b.setState(st);
      return b.node;
    });
    const slots = UI_STATES.map((st, i) => {
      const s = add(createSlot(scene, 'modal'));
      s.set(icon(i + 5), [20, 7, 5, 12, 3][i] ?? 1, st);
      return s.node;
    });
    const empty = add(createSlot(scene, 'modal'));
    empty.set(null, 0);
    sections.push(row([...iconButtons, ...slots, empty.node]));
    sections.push(
      row(
        UI_STATES.map((st, i) => {
          const b = add(createButton(scene, 'modal', { text: names[i] ?? '', frame: icon(i + 2), w: fixed(88) }));
          b.setState(st);
          return b.node;
        }),
      ),
    );
    sections.push(
      row(
        UI_STATES.map((st, i) => {
          const c = add(createChip(scene, 'modal', i % 2 === 0 ? 'dark' : 'paper'));
          c.set(icon(i + 7), String([1, 12, 3, 20, 4][i] ?? 1), st);
          return c.node;
        }),
      ),
    );
    const list = (surface: 'dark' | 'paper'): LayoutNode =>
      box(
        { dir: 'col', gap: SPACE.s, w: fixed(228) },
        UI_STATES.map((st, i) => {
          const r = add(createListRow(scene, 'modal', surface));
          // La última, con un texto que no cabe: prueba el «…» de la fila.
          r.set(
            icon(i + 3),
            i === 4 ? t('chronicle.site.walls', { site: t('site.house.name') }) : (names[i] ?? ''),
            st,
          );
          r.chip.set(icon(i + 9), String(i + 1), st === 'short' || st === 'off' ? st : 'normal');
          return r.node;
        }),
      );
    sections.push(row([list('dark'), list('paper')]));
  } else {
    const card = (surface: 'dark' | 'paper', i: number, st: (typeof UI_STATES)[number]): LayoutNode => {
      const c = add(createCard(scene, 'modal', { surface, width: 150 }));
      const id = ['tripwire', 'photocell', 'pressure-plate'][i] ?? 'timer';
      c.set(
        icon(i),
        t(`component.${id}.name`),
        t(`component.${id}.desc`, { length: 8 }),
        `${t('recipe.unknown.name')}\n${t('station.unknown.name')}`,
        st,
      );
      return c.node;
    };
    sections.push(row([card('dark', 0, 'normal'), card('paper', 1, 'chosen'), card('dark', 2, 'short')], SPACE.s));
    const strip = add(createStrip(scene, 'modal', { width: 300, maxItems: 20 }));
    strip.setCount(20);
    for (let i = 0; i < 20; i++) strip.setItem(i, icon(i), UI_STATES[i % UI_STATES.length]);
    strip.scroll(2);
    const toasts = add(createToasts(scene, 'modal', 200, 3));
    const soil = t('component.pressure-plate.definite');
    toasts.push(icon(1), t('chronicle.puddle.formed.other', { soil, count: 12 }), 0);
    toasts.push(icon(2), t('chronicle.site.walls', { site: t('site.house.name') }), 0, 'short');
    toasts.push(null, t('chronicle.site.built', { stage: t('site.stage.roof'), site: t('site.house.name') }), 0);
    sections.push(strip.node, toasts.node);
  }

  const root = box({ dir: 'col', gap: SPACE.l }, sections);
  const m = SPACE.m;
  const l = insets.left + m;
  const top = insets.top + m;
  layoutRoot(root, l, top, BASE_WIDTH - insets.right - m - l, BASE_HEIGHT - insets.bottom - m - top);
  for (const w of widgets) w.sync();
}
