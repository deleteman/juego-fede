// Cola anillo de los eventos `trap.*` que dejan efecto en el sitio (colocar, retirar, rearmar, sentir, disparar,
// golpear). Preasignada: guardar o vaciar no crea objetos. Solo traduce el evento a (efecto, pieza, casilla); qué
// pasó lo decidió la sim.
import { HIT, TRAP_EVENTS, type SimEvent } from '@barbecho/sim';

export const TFX = {
  placed: 0,
  removed: 1,
  rearmed: 2,
  sensed: 3,
  fired: 4,
  /** Un zombie aturdido o derribado por la trampa. */
  hit: 5,
  /** Un zombie rematado por la trampa. */
  killed: 6,
  /** La batería se quedó sin carga. */
  drained: 7,
} as const;
export type TrapFxKind = (typeof TFX)[keyof typeof TFX];

/** `kind`: tipo de componente (índice en componentOrder); `tile`: y·ancho + x. */
export type TrapEntry = { fx: TrapFxKind; kind: number; tile: number };

/** De un evento de la sim a (efecto, pieza, casilla), o false si no deja efecto en el sitio. */
export function decodeTrap(e: Readonly<SimEvent>, out: TrapEntry): boolean {
  const a = e.actors;
  out.kind = a[0] ?? 0;
  out.tile = a[1] ?? 0;
  switch (e.type) {
    case TRAP_EVENTS.placed:
      out.fx = TFX.placed;
      return true;
    case TRAP_EVENTS.removed:
      out.fx = TFX.removed;
      return true;
    case TRAP_EVENTS.rearmed:
      out.fx = TFX.rearmed;
      return true;
    case TRAP_EVENTS.sensed:
      out.fx = TFX.sensed;
      return true;
    case TRAP_EVENTS.fired:
      out.fx = TFX.fired;
      return true;
    case TRAP_EVENTS.drained:
      out.fx = TFX.drained;
      return true;
    case TRAP_EVENTS.hit:
      out.tile = a[2] ?? 0;
      out.fx = a[3] === HIT.killed ? TFX.killed : TFX.hit;
      return true;
    default:
      return false;
  }
}

export type TrapQueue = {
  push(e: Readonly<SimEvent>): void;
  /** Saca la entrada más antigua en `out`; false si la cola está vacía. */
  pop(out: TrapEntry): boolean;
};

/** Al llenarse se descarta lo más viejo: un efecto perdido no cambia nada del juego. */
export function createTrapQueue(size = 32): TrapQueue {
  const fx = new Uint8Array(size);
  const kind = new Uint8Array(size);
  const tile = new Int32Array(size);
  const scratch: TrapEntry = { fx: TFX.placed, kind: 0, tile: 0 };
  let head = 0;
  let count = 0;
  return {
    push(e) {
      if (!decodeTrap(e, scratch)) return;
      const i = (head + count) % size;
      fx[i] = scratch.fx;
      kind[i] = scratch.kind;
      tile[i] = scratch.tile;
      if (count < size) count++;
      else head = (head + 1) % size;
    },
    pop(out) {
      if (count === 0) return false;
      out.fx = (fx[head] ?? 0) as TrapFxKind;
      out.kind = kind[head] ?? 0;
      out.tile = tile[head] ?? 0;
      head = (head + 1) % size;
      count--;
      return true;
    },
  };
}
