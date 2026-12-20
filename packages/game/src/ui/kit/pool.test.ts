import { describe, expect, it } from 'vitest';
import { createPool } from './pool';

describe('createPool', () => {
  it('crea todo al principio y nunca después', () => {
    let made = 0;
    const shown = new Map<number, boolean>();
    const pool = createPool(
      3,
      (i) => {
        made++;
        return { i };
      },
      (it, on) => shown.set(it.i, on),
    );
    expect(made).toBe(3);
    expect([...shown.values()]).toEqual([false, false, false]);
    const a = pool.acquire();
    const b = pool.acquire();
    const c = pool.acquire();
    expect(pool.acquire()).toBeNull();
    expect(shown.get(1)).toBe(true);
    pool.release(b!);
    expect(shown.get(1)).toBe(false);
    expect(pool.acquire()).toBe(b);
    pool.releaseAll();
    pool.acquire();
    expect(made).toBe(3);
    expect(a).not.toBe(c);
  });

  it('recorre los activos en orden de petición', () => {
    const pool = createPool(
      4,
      (i) => ({ i }),
      () => {},
    );
    const a = pool.acquire()!;
    const b = pool.acquire()!;
    const c = pool.acquire()!;
    pool.release(b);
    const seen: number[] = [];
    pool.forEachActive((it) => seen.push(it.i));
    expect(seen).toEqual([a.i, c.i]);
    expect(pool.active).toBe(2);
  });
});
