// Grafo de componentes (ADR 0005): nodos en SoA y cables en arrays paralelos. Lo que se guarda vive en `Traps`;
// lo derivado (orden topológico, entradas por nodo, casillas vigiladas) está en traps-graph.ts.
import { COMPONENT_INPUTS, POWER_PORT, type ComponentBehavior, type Content } from '@barbecho/content';
import { markTrapsDirty } from './traps-graph';
import { NO_EVENT } from './world';

export type TrapsContent = Pick<Content, 'traps' | 'components' | 'componentOrder' | 'terrain'>;

/** Puertos: 0 = `in` o `a`, 1 = `b`, 2 = `power`. */
export const PORT_POWER = 2;

/** Quién activa un sensor (actors[2] de `trap.sensed`): el jugador, 1 + tipo de zombie, o nadie. */
export const WHO_PLAYER = 0;
/** Lo disparó el jugador a mano en una prueba de día (`trapTest`). */
export const WHO_TEST = 254;
export const WHO_NONE = 255;

export type Traps = {
  capacity: number;
  count: number;
  /** Id estable del próximo componente colocado. */
  nextId: number;
  /** Índice en componentOrder. */
  kind: Uint8Array;
  x: Int16Array;
  y: Int16Array;
  /** Otro extremo del cable trampa (= x, y en el resto). */
  x2: Int16Array;
  y2: Int16Array;
  /** 1 = cuerda tensa (mecánicos): puede disparar. Los eléctricos siempre valen 1. */
  armed: Uint8Array;
  /** Salida de este tick. */
  out: Uint8Array;
  /** Entradas del tick anterior (bit 0 = puerto 0, bit 1 = puerto 1): para los flancos. */
  inPrev: Uint8Array;
  /** Temporizador: ticks que faltan (retardo) o que lleva (latido). */
  counter: Int32Array;
  /** Batería: carga que le queda. */
  charge: Int32Array;
  /** Id del evento que puso su salida a 1 la última vez (al colocarlo, el de `trap.placed`). */
  cause: Uint32Array;
  /** Fila → id estable. */
  id: Uint32Array;
  wireCapacity: number;
  wireCount: number;
  /** Filas de origen y destino de cada cable, y puerto de destino. */
  wireFrom: Int16Array;
  wireTo: Int16Array;
  wirePort: Uint8Array;
};

export function emptyTraps(capacity: number, wireCapacity: number): Traps {
  return {
    capacity,
    count: 0,
    nextId: 1,
    kind: new Uint8Array(capacity),
    x: new Int16Array(capacity),
    y: new Int16Array(capacity),
    x2: new Int16Array(capacity),
    y2: new Int16Array(capacity),
    armed: new Uint8Array(capacity),
    out: new Uint8Array(capacity),
    inPrev: new Uint8Array(capacity),
    counter: new Int32Array(capacity),
    charge: new Int32Array(capacity),
    cause: new Uint32Array(capacity).fill(NO_EVENT),
    id: new Uint32Array(capacity),
    wireCapacity,
    wireCount: 0,
    wireFrom: new Int16Array(wireCapacity),
    wireTo: new Int16Array(wireCapacity),
    wirePort: new Uint8Array(wireCapacity),
  };
}

export function createTraps(content: Pick<Content, 'traps'>): Traps {
  return emptyTraps(content.traps.capacity, content.traps.wireCapacity);
}

/** Guardados anteriores a v23 (o con otra capacidad) cargan una tabla mínima: se agranda conservando lo que haya. */
export function ensureTraps(t: Traps, content: Pick<Content, 'traps'>): void {
  const cap = Math.max(content.traps.capacity, t.count);
  const wcap = Math.max(content.traps.wireCapacity, t.wireCount);
  if (t.capacity !== cap || t.wireCapacity !== wcap) {
    const fresh = emptyTraps(cap, wcap);
    for (let i = 0; i < t.count; i++) copyRow(t, i, fresh, i);
    for (let w = 0; w < t.wireCount; w++) {
      fresh.wireFrom[w] = t.wireFrom[w] ?? 0;
      fresh.wireTo[w] = t.wireTo[w] ?? 0;
      fresh.wirePort[w] = t.wirePort[w] ?? 0;
    }
    fresh.count = t.count;
    fresh.wireCount = t.wireCount;
    fresh.nextId = t.nextId;
    Object.assign(t, fresh);
  }
  markTrapsDirty(t);
}

function copyRow(a: Traps, i: number, b: Traps, j: number): void {
  b.kind[j] = a.kind[i] ?? 0;
  b.x[j] = a.x[i] ?? 0;
  b.y[j] = a.y[i] ?? 0;
  b.x2[j] = a.x2[i] ?? 0;
  b.y2[j] = a.y2[i] ?? 0;
  b.armed[j] = a.armed[i] ?? 0;
  b.out[j] = a.out[i] ?? 0;
  b.inPrev[j] = a.inPrev[i] ?? 0;
  b.counter[j] = a.counter[i] ?? 0;
  b.charge[j] = a.charge[i] ?? 0;
  b.cause[j] = a.cause[i] ?? NO_EVENT;
  b.id[j] = a.id[i] ?? 0;
}

/** Fila del componente con id estable `id`, o −1. */
export function trapRow(t: Traps, id: number): number {
  for (let i = 0; i < t.count; i++) if (t.id[i] === id) return i;
  return -1;
}

/** Puerto de destino por nombre para un comportamiento, o −1 si no lo tiene. */
export function portIndex(behavior: ComponentBehavior, port: string, electric: boolean): number {
  if (port === POWER_PORT) return electric ? PORT_POWER : -1;
  return COMPONENT_INPUTS[behavior].indexOf(port);
}

/** Quita el componente de la fila `r` y sus cables (swap-remove con remap de las filas de los cables). */
export function removeTrapRow(t: Traps, r: number): void {
  let w = 0;
  while (w < t.wireCount) {
    if (t.wireFrom[w] === r || t.wireTo[w] === r) removeWire(t, w);
    else w++;
  }
  const last = t.count - 1;
  if (r !== last) {
    copyRow(t, last, t, r);
    for (let k = 0; k < t.wireCount; k++) {
      if (t.wireFrom[k] === last) t.wireFrom[k] = r;
      if (t.wireTo[k] === last) t.wireTo[k] = r;
    }
  }
  t.count = last;
  markTrapsDirty(t);
}

function removeWire(t: Traps, w: number): void {
  const last = t.wireCount - 1;
  t.wireFrom[w] = t.wireFrom[last] ?? 0;
  t.wireTo[w] = t.wireTo[last] ?? 0;
  t.wirePort[w] = t.wirePort[last] ?? 0;
  t.wireCount = last;
}
