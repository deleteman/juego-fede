import { CONTENT } from '@barbecho/content';
import { afterEach, describe, expect, it } from 'vitest';
import { createWorld, deserialize, serialize, tickOfHour, type SimEvent } from '@barbecho/sim';
import { createSimHost } from './host';
import type { FromWorker } from './protocol';

const ports: MessagePort[] = [];

function channel(): [MessagePort, MessagePort] {
  const { port1, port2 } = new MessageChannel();
  ports.push(port1, port2);
  return [port1, port2];
}

async function until(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (cond()) return;
    await new Promise((r) => setTimeout(r, 1));
  }
  throw new Error('la condición no se cumplió a tiempo');
}

afterEach(() => {
  for (const p of ports.splice(0)) p.close();
});

describe('host', () => {
  it('reutiliza los buffers cuando el cliente los devuelve', async () => {
    const [main, worker] = channel();
    const host = createSimHost(worker, 7, CONTENT);
    let received = 0;
    main.onmessage = (event: MessageEvent<FromWorker>) => {
      if (event.data.kind !== 'snapshot') return;
      received++;
      main.postMessage({ kind: 'recycle', buf: event.data.buf }, [event.data.buf]);
    };
    for (let i = 0; i < 20; i++) {
      host.step();
      await until(() => received === i + 1 && host.stats().free > 0);
    }
    expect(host.stats()).toMatchObject({ tick: 20, allocated: 1, dropped: 0 });
  });

  it('publica métricas una vez por segundo de sim cuando avanza', async () => {
    const [main, worker] = channel();
    const host = createSimHost(worker, 7, CONTENT);
    const stats: FromWorker[] = [];
    main.onmessage = (event: MessageEvent<FromWorker>) => {
      if (event.data.kind === 'stats') stats.push(event.data);
    };
    for (let i = 0; i < 25; i++) host.step();
    await until(() => stats.length === 2);
    const { count, gritones } = CONTENT.zombies.spawn;
    expect(stats[0]).toMatchObject({ kind: 'stats', agents: 1 + count + gritones });
  });

  it('se salta la publicación sin reservar más cuando no vuelve ningún buffer', () => {
    const [, worker] = channel();
    const host = createSimHost(worker, 7, CONTENT);
    for (let i = 0; i < 10; i++) host.step();
    expect(host.stats()).toMatchObject({ tick: 10, allocated: 3, dropped: 7 });
  });

  it('arranca desde el guardado, y desde la copia cuando el guardado está corrupto', async () => {
    const world = createWorld(7, CONTENT);
    world.tick = 1234;
    const save = serialize(world);
    const sources: string[] = [];
    for (const [s, b] of [
      [save, null],
      [new ArrayBuffer(8), save],
      [new ArrayBuffer(8), null],
    ] as const) {
      const [main, worker] = channel();
      main.onmessage = (event: MessageEvent<FromWorker>) => {
        if (event.data.kind === 'loaded') sources.push(event.data.source);
      };
      const host = createSimHost(worker, 7, CONTENT, 10, { save: s, backup: b });
      expect(host.stats().tick).toBe(s === save || b === save ? 1234 : 0);
    }
    await until(() => sources.length === 3);
    expect(sources).toEqual(['save', 'backup', 'new']);
  });

  it('mete en la mochila lo de ?backpack al arrancar y salta lo que no existe', async () => {
    const [main, worker] = channel();
    let units = -1;
    main.onmessage = (event: MessageEvent<FromWorker>) => {
      if (event.data.kind !== 'save') return;
      const loaded = deserialize(event.data.buf);
      if (loaded.ok) units = loaded.world.storage.qty.reduce((a, q) => a + q, 0);
    };
    createSimHost(worker, 7, CONTENT, 10, {
      backpack: [
        ['firewood', 3],
        ['wood', 5],
      ],
    });
    main.postMessage({ kind: 'save' });
    await until(() => units >= 0);
    expect(units).toBe(3);
  });

  it('manda un guardado que rota al amanecer y otro que no cuando se le pide', async () => {
    const [main, worker] = channel();
    const saves: { rotate: boolean; day: number; tick: number }[] = [];
    main.onmessage = (event: MessageEvent<FromWorker>) => {
      const msg = event.data;
      if (msg.kind === 'snapshot') main.postMessage({ kind: 'recycle', buf: msg.buf }, [msg.buf]);
      if (msg.kind !== 'save') return;
      const loaded = deserialize(msg.buf);
      saves.push({ rotate: msg.rotate, day: msg.day, tick: loaded.ok ? loaded.world.tick : -1 });
    };
    const host = createSimHost(worker, 7, CONTENT);
    const dawn = tickOfHour(CONTENT.config.dawnHour, CONTENT.config.ticksPerDay);
    for (let i = 0; i <= dawn; i++) host.step();
    main.postMessage({ kind: 'save' });
    await until(() => saves.length === 1 && host.stats().tick > dawn);
    await until(() => (host.step(), saves.length === 2));
    expect(saves[0]).toEqual({ rotate: true, day: 0, tick: dawn + 1 });
    expect(saves[1]?.rotate).toBe(false);
  });

  it('pasa la noche de golpe cuando el jugador se refugia y avisa con los eventos', async () => {
    const { ticksPerDay, duskHour, dawnHour } = CONTENT.config;
    const world = createWorld(7, CONTENT);
    world.tick = tickOfHour(duskHour, ticksPerDay) + 1;
    const bed = CONTENT.sites['house']?.bed ?? [0, 0];
    world.player.x = bed[0]; // se duerme junto a la cama de un refugio (ADR 0004)
    world.player.y = bed[1];
    const [main, worker] = channel();
    const events: SimEvent[] = [];
    main.onmessage = (event: MessageEvent<FromWorker>) => {
      if (event.data.kind === 'events') events.push(...event.data.events);
    };
    const host = createSimHost(worker, 7, CONTENT, 10, { save: serialize(world) });
    main.postMessage({ kind: 'command', command: { type: 'sleep' } });
    await until(() => host.stats().queued === 1);
    host.step(); // aplica sleep y avanza la primera ráfaga
    host.step(); // la noche dura más de una ráfaga
    const types = (): string[] => events.map((e) => e.type);
    await until(() => types().includes('player.woke'));
    const woke = events.find((e) => e.type === 'player.woke');
    expect(woke?.tick).toBe(ticksPerDay + tickOfHour(dawnHour, ticksPerDay));
    expect(host.stats().tick).toBeGreaterThan(woke?.tick ?? Infinity);
    expect(types()).toEqual(expect.arrayContaining(['player.slept', 'day.dawn', 'player.woke']));
  });
});
