// Arranca el worker real de la sim y devuelve el cliente del hilo principal.
import { createSimClient, type ClientOptions, type SimClient } from './client';

export type StartOptions = Omit<ClientOptions, 'now'>;

export function startSim(options: StartOptions): SimClient {
  const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
  worker.onerror = (e) => {
    // Sin la sim no hay juego: que aparezca como error no capturado (lo detecta el smoke).
    throw new Error(`sim worker: ${e.message}`);
  };
  return createSimClient(worker, { ...options, now: () => performance.now() });
}
