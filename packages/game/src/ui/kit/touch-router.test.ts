import { describe, expect, it } from 'vitest';
import { createTouchRouter, type TouchLayer, type TouchTarget } from './touch-router';

type Spy = TouchTarget & { log: string[] };

/** Destino que acepta los toques dentro de [x0, x1) (o todos si `when` lo dice). */
function target(layer: TouchLayer, x0: number, x1: number, when: () => boolean = () => true): Spy {
  const log: string[] = [];
  return {
    layer,
    log,
    down(x, _y, id) {
      const ok = when() && x >= x0 && x < x1;
      if (ok) log.push(`down${id}`);
      return ok;
    },
    move(_x, _y, id) {
      log.push(`move${id}`);
    },
    up(_x, _y, id) {
      log.push(`up${id}`);
    },
  };
}

describe('touchRouter', () => {
  it('da el toque a la capa más alta aunque se registre después cuando dos capas lo quieren', () => {
    const stick = target('stick', 0, 480);
    const panel = target('panel', 100, 200);
    const modal = target('modal', 150, 300);
    const r = createTouchRouter([stick, panel, modal]);
    expect(r.down(160, 0, 1)).toBe(2);
    expect(r.down(120, 0, 2)).toBe(1);
    expect(r.down(50, 0, 3)).toBe(0);
  });

  it('respeta el orden de registro dentro de una misma capa', () => {
    const a = target('panel', 0, 100);
    const b = target('panel', 0, 100);
    const r = createTouchRouter([a, b]);
    expect(r.down(10, 0, 0)).toBe(0);
    expect(b.log).toEqual([]);
  });

  it('manda el movimiento y el final solo al dueño cuando hay varios dedos', () => {
    const stick = target('stick', 0, 240);
    const button = target('panel', 400, 480);
    const r = createTouchRouter([stick, button]);
    r.down(50, 0, 0);
    r.down(420, 0, 1);
    r.move(60, 0, 0);
    r.move(430, 0, 1);
    r.up(60, 0, 0);
    expect(stick.log).toEqual(['down0', 'move0', 'up0']);
    expect(button.log).toEqual(['down1', 'move1']);
    expect(r.owner(0)).toBe(-1);
    expect(r.owner(1)).toBe(1);
  });

  it('no suelta el dedo al pasar por encima de un panel cuando lo tiene el joystick', () => {
    const stick = target('stick', 0, 240);
    const panel = target('panel', 0, 480);
    let open = false;
    const r = createTouchRouter([stick, target('modal', 0, 480, () => open), panel]);
    panel.down = () => false; // el panel no quiere este toque
    r.down(50, 0, 0);
    open = true;
    r.move(300, 0, 0);
    expect(r.owner(0)).toBe(0);
    expect(stick.log).toEqual(['down0', 'move0']);
  });

  it('deja el toque sin dueño cuando nadie lo quiere, y no avisa a nadie al levantarlo', () => {
    const a = target('panel', 0, 10);
    const r = createTouchRouter([a]);
    expect(r.down(100, 0, 4)).toBe(-1);
    r.up(100, 0, 4);
    expect(a.log).toEqual([]);
  });

  it('un destino de capa alta que lo acepta todo (agarrón) se lleva cualquier toque cuando está activo', () => {
    let grabbed = false;
    const stick = target('stick', 0, 480);
    const grab = target('panel', 0, 480, () => grabbed);
    const r = createTouchRouter([stick, grab]);
    expect(r.down(10, 0, 0)).toBe(0);
    r.up(10, 0, 0);
    grabbed = true;
    expect(r.down(10, 0, 0)).toBe(1);
  });
});
