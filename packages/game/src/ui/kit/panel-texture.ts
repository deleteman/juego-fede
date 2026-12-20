// El único marco de la UI (ADR 0006): una textura de 9×9 por superficie (oscura, papel) y por variante (la de siempre,
// resaltada, hundida, de falta), con esquinas recortadas un píxel y 3 px por lado para el 9-slice. Se genera una vez, al montar la UI.
import * as Phaser from 'phaser';
import { RIMS, type Surface } from './state';
import type { Rim } from './state';
import { ALPHA, COLOR } from './theme';

export const PANEL_SIZE = 9;
/** Ancho de cada borde del 9-slice: marco de 1 px más 2 de fondo, para que las esquinas no se estiren. */
export const PANEL_SLICE = 3;

const RIM_COLOR: Readonly<Record<Surface, Readonly<Record<Rim, number>>>> = {
  dark: { plain: COLOR.border, lit: COLOR.note, down: COLOR.border, short: COLOR.short },
  paper: { plain: COLOR.border, lit: COLOR.border, down: COLOR.border, short: COLOR.shortInk },
};

const FILL: Readonly<Record<Surface, Readonly<Record<Rim, number>>>> = {
  dark: { plain: COLOR.dark, lit: COLOR.dark, down: COLOR.border, short: COLOR.dark },
  paper: { plain: COLOR.paper, lit: COLOR.paperLit, down: COLOR.paperDown, short: COLOR.paper },
};

export const panelKey = (surface: Surface, rim: Rim): string => `ui-panel-${surface}-${rim}`;

const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export function ensurePanelTextures(textures: Phaser.Textures.TextureManager): void {
  for (const surface of ['dark', 'paper'] as const) {
    for (const rim of RIMS) {
      const key = panelKey(surface, rim);
      if (textures.exists(key)) continue;
      const tex = textures.createCanvas(key, PANEL_SIZE, PANEL_SIZE);
      if (tex === null) throw new Error(`no se pudo crear la textura ${key}`);
      const ctx = tex.getContext();
      const n = PANEL_SIZE;
      ctx.clearRect(0, 0, n, n);
      ctx.fillStyle = css(FILL[surface][rim], surface === 'dark' ? ALPHA.panel : 1);
      ctx.fillRect(1, 1, n - 2, n - 2);
      ctx.fillStyle = css(RIM_COLOR[surface][rim]);
      ctx.fillRect(1, 0, n - 2, 1);
      ctx.fillRect(1, n - 1, n - 2, 1);
      ctx.fillRect(0, 1, 1, n - 2);
      ctx.fillRect(n - 1, 1, 1, n - 2);
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
}
