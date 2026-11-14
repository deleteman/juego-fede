// Punto de entrada del Web Worker: espera `init`, crea el host y lo avanza a 10 Hz.
import { CONTENT } from '@barbecho/content';
import { createSimHost } from './host';
import { createFixedStep } from './loop';
import { TICK_MS, type Port, type ToWorker } from './protocol';

// El tsconfig de game usa lib DOM (no WebWorker), así que self no está tipado como worker.
const port = self as unknown as Port;

port.onmessage = (event) => {
  const msg = event.data as ToWorker;
  if (msg.kind !== 'init') return;
  const host = createSimHost(port, msg.seed, CONTENT); // reemplaza onmessage
  const advance = createFixedStep(host.step, TICK_MS);
  setInterval(() => advance(performance.now()), TICK_MS / 4);
};
