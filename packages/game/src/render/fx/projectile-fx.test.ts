import { CONTENT } from '@barbecho/content';
import { createProjectileView, type ProjectileView } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { TILE } from '../../app';
import { flightPoint, type FlightPoint } from './projectile-fx';

const at = (id: string): number => CONTENT.weaponOrder.indexOf(id);

function view(weapon: string): ProjectileView {
  const v = createProjectileView();
  v.count = 1;
  v.weapon[0] = at(weapon);
  v.fromX[0] = 2;
  v.fromY[0] = 3;
  v.toX[0] = 10;
  v.toY[0] = 3;
  v.launch[0] = 100;
  v.land[0] = 106;
  return v;
}

describe('flightPoint', () => {
  it('va de donde sale a donde cae y no se ve fuera del vuelo', () => {
    const v = view('slingshot');
    const p: FlightPoint = { x: 0, y: 0, h: 0, dirX: 0, dirY: 0 };
    expect(flightPoint(v, 0, 99.5, p)).toBe(false);
    expect(flightPoint(v, 0, 106.5, p)).toBe(false);
    expect(flightPoint(v, 0, 103, p)).toBe(true);
    // El punto del suelo es el de la sim (los pies de quien lanza), no el centro de su tile (2.7e2d).
    expect(p.x).toBeCloseTo(6 * TILE);
    expect(p.y).toBeCloseTo(3 * TILE);
    expect([p.dirX, p.dirY]).toEqual([1, 0]);
  });

  it('sube el petardo en parábola, más alto a mitad, y la piedra va a ras', () => {
    const p: FlightPoint = { x: 0, y: 0, h: 0, dirX: 0, dirY: 0 };
    const cracker = view('firecracker');
    flightPoint(cracker, 0, 103, p);
    const top = p.h;
    flightPoint(cracker, 0, 101, p);
    expect(top).toBeGreaterThan(p.h);
    flightPoint(cracker, 0, 106, p);
    expect(p.h).toBeCloseTo(0);
    const stone = view('slingshot');
    flightPoint(stone, 0, 103, p);
    expect(p.h).toBeLessThan(top);
  });
});
