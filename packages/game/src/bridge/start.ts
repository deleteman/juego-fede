// Arranca el worker real de la sim y devuelve el cliente del hilo principal.
import { createSimClient, type SimClient } from './client';

export function startSim(seed: number, timescale = 1): SimClient {
  const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
  worker.onerror = (e) => {
    // Sin la sim no hay juego: que aparezca como error no capturado (lo detecta el smoke).
    throw new Error(`sim worker: ${e.message}`);
  };
  return createSimClient(worker, { seed, timescale, now: () => performance.now() });
}
