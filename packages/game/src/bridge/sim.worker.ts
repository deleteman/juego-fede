// Punto de entrada del Web Worker: espera `init`, crea el host y lo avanza a 10 Hz × timescale.
import { CONTENT } from '@barbecho/content';
import { createSimHost } from './host';
import { createFixedStep } from './loop';
import { MAX_TIMESCALE, TICK_HZ, TICK_MS, type Port, type ToWorker } from './protocol';

// El tsconfig de game usa lib DOM (no WebWorker), así que self no está tipado como worker.
const port = self as unknown as Port;

port.onmessage = (event) => {
  const msg = event.data as ToWorker;
  if (msg.kind !== 'init') return;
  const scale = Math.min(MAX_TIMESCALE, Math.max(1, Math.floor(msg.timescale)));
  let paused = false;
  // Al reanudar se crea un paso fijo nuevo: el tiempo en segundo plano no se recupera a ráfagas.
  const newStep = (): ((now: number) => number) => createFixedStep(host.step, TICK_MS / scale, 5 * scale);
  const host = createSimHost(port, msg.seed, withZombies(msg.zombies), TICK_HZ * scale, {
    save: msg.save,
    backup: msg.backup,
    backpack: msg.backpack,
    onControl: (kind) => {
      paused = kind === 'pause';
      if (!paused) advance = newStep();
    },
  }); // reemplaza onmessage
  let advance = newStep();
  setInterval(() => {
    if (!paused) advance(performance.now());
  }, TICK_MS / 4);
};

/** El content con otro número de errantes iniciales (`?zombies=`): una copia, el bundle sigue congelado. */
function withZombies(count: number | null): typeof CONTENT {
  if (count === null) return CONTENT;
  const n = Math.min(CONTENT.zombies.capacity, Math.max(0, Math.floor(count)));
  return { ...CONTENT, zombies: { ...CONTENT.zombies, spawn: { ...CONTENT.zombies.spawn, count: n } } };
}
