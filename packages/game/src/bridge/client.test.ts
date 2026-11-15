import { CONTENT } from '@barbecho/content';
import { afterEach, describe, expect, it } from 'vitest';
import { createRenderFrame, createSimClient } from './client';
import { moveIntent } from './commands';
import { createSimHost, type SimHost } from './host';
import { TICK_MS } from './protocol';

const ports: MessagePort[] = [];

async function until(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (cond()) return;
    await new Promise((r) => setTimeout(r, 1));
  }
  throw new Error('la condición no se cumplió a tiempo');
}

/** Cliente y host unidos por un MessageChannel, con reloj manual. */
function bridge(): { host: SimHost; client: ReturnType<typeof createSimClient>; clock: { now: number } } {
  const { port1, port2 } = new MessageChannel();
  ports.push(port1, port2);
  const clock = { now: 0 };
  const host = createSimHost(port2, 7, CONTENT);
  const client = createSimClient(port1, {
    seed: 7,
    width: CONTENT.terrain.width,
    height: CONTENT.terrain.height,
    now: () => clock.now,
  });
  return { host, client, clock };
}

async function stepAndWait(host: SimHost, client: ReturnType<typeof createSimClient>): Promise<void> {
  host.step();
  const expected = host.stats().tick;
  await until(() => client.latest().tick === expected);
}

afterEach(() => {
  for (const p of ports.splice(0)) p.close();
});

describe('client', () => {
  it('refleja un comando enviado en el siguiente snapshot', async () => {
    const { host, client } = bridge();
    await stepAndWait(host, client);
    expect(client.latest()).toMatchObject({ tick: 1, playerX: 0, playerY: 0 });

    client.send(moveIntent(1, 0));
    await until(() => host.stats().queued === 1);
    await stepAndWait(host, client);
    expect(client.latest().tick).toBe(2);
    expect(client.latest().playerX).toBeCloseTo(CONTENT.config.playerSpeed);
  });

  it('no devuelve frame cuando aún no llegó ningún snapshot', () => {
    const { client } = bridge();
    expect(client.sample(0, createRenderFrame())).toBe(false);
  });

  it('interpola entre los dos últimos snapshots según el tiempo desde la llegada', async () => {
    const { host, client, clock } = bridge();
    client.send(moveIntent(1, 0));
    await until(() => host.stats().queued === 1);
    await stepAndWait(host, client);
    clock.now = 1000;
    await stepAndWait(host, client);
    const out = createRenderFrame();

    client.sample(1000, out);
    expect(out.tick).toBe(1);
    client.sample(1000 + TICK_MS / 2, out);
    expect(out.tick).toBeCloseTo(1.5);
    expect(out.playerX).toBeCloseTo(1.5 * CONTENT.config.playerSpeed);
    client.sample(1000 + TICK_MS * 3, out);
    expect(out.tick).toBe(2);
  });

  it('descarta el snapshot cuando la versión no coincide', async () => {
    const { port1, port2 } = new MessageChannel();
    ports.push(port1, port2);
    const client = createSimClient(port1, {
      seed: 7,
      width: CONTENT.terrain.width,
      height: CONTENT.terrain.height,
      now: () => 0,
    });
    const buf = new ArrayBuffer(16);
    new DataView(buf).setUint16(0, 99, true);
    port2.postMessage({ kind: 'snapshot', buf }, [buf]);
    await until(() => client.rejected() === 1);
    expect(client.sample(0, createRenderFrame())).toBe(false);
  });
});
