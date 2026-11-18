// Tabla SoA genérica de agentes: un typed array por campo, filas densas [0, count).
// Borrar = swap-remove; el id externo es estable (slot + generación) aunque la fila se mueva.
// Ningún `new` tras `createAgentTable`: spawn y remove solo escriben en arrays ya reservados.

/** Id que no apunta a ningún agente. */
export const NO_AGENT = -1;

const SLOT_BITS = 16;
const SLOT_MASK = (1 << SLOT_BITS) - 1;
const SLOT_SPAN = 1 << SLOT_BITS;
/** 15 bits de generación: id = gen · 2¹⁶ + slot cabe en un Int32 positivo. */
const GEN_MASK = 0x7fff;
/** Máximo de agentes por tabla: lo que cabe en los bits del slot. */
export const MAX_AGENT_CAPACITY = SLOT_SPAN;

export type AgentTable = {
  readonly capacity: number;
  /** Filas vivas: los campos son válidos en [0, count). */
  count: number;
  /** Posición en tiles. */
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** Velocidad en tiles por tick. */
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  /** Estado de la máquina de cada tipo (lo interpreta su sistema). */
  readonly state: Uint8Array;
  /** Tipo de agente (índice en el contenido). */
  readonly kind: Uint8Array;
  /** Memoria: último punto de interés y tick en que se recordó. */
  readonly memX: Float32Array;
  readonly memY: Float32Array;
  readonly memT: Int32Array;
  /** Id + 1 del evento que causó el recuerdo (0 = sin causa rastreable: olor, vista). */
  readonly memC: Int32Array;
  /** Reloj propio de cada tipo (p. ej. el tick del último grito del Gritón). */
  readonly timer: Int32Array;
  /** Tick en que deja de estar inmovilizado (aturdido, derribado); 0 = libre. */
  readonly hold: Int32Array;
  /** Tick hasta el que ignora al jugador (no lo ve, ni lo oye, ni lo huele): tras un agarrón; 0 = nunca. */
  readonly calm: Int32Array;
  /** Tick en que se consume ardiendo; 0 = no arde (zombie-burn.ts). */
  readonly burn: Int32Array;
  /** Id + 1 del evento que lo prendió (0 = no arde): causa de su luz, de lo que prende y de su final. */
  readonly burnC: Int32Array;
  /** Fila → id estable. */
  readonly indexToId: Int32Array;
  /** Slot → fila, o -1 si el slot está libre. */
  readonly slotToIndex: Int32Array;
  /** Generación actual de cada slot; sube al liberarlo para invalidar ids viejos. */
  readonly gen: Uint16Array;
  /** Pila de slots libres en [0, freeTop). */
  readonly freeSlots: Int32Array;
  freeTop: number;
};

export function createAgentTable(capacity: number): AgentTable {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_AGENT_CAPACITY) {
    throw new RangeError(`capacidad de agentes fuera de rango: ${capacity}`);
  }
  const freeSlots = new Int32Array(capacity);
  // El primer spawn toma el slot 0, el segundo el 1…
  for (let i = 0; i < capacity; i++) freeSlots[i] = capacity - 1 - i;
  return {
    capacity,
    count: 0,
    x: new Float32Array(capacity),
    y: new Float32Array(capacity),
    vx: new Float32Array(capacity),
    vy: new Float32Array(capacity),
    state: new Uint8Array(capacity),
    kind: new Uint8Array(capacity),
    memX: new Float32Array(capacity),
    memY: new Float32Array(capacity),
    memT: new Int32Array(capacity),
    memC: new Int32Array(capacity),
    timer: new Int32Array(capacity),
    hold: new Int32Array(capacity),
    calm: new Int32Array(capacity),
    burn: new Int32Array(capacity),
    burnC: new Int32Array(capacity),
    indexToId: new Int32Array(capacity).fill(NO_AGENT),
    slotToIndex: new Int32Array(capacity).fill(-1),
    gen: new Uint16Array(capacity),
    freeSlots,
    freeTop: capacity,
  };
}

/** Fila del agente `id`, o -1 si no existe (nunca existió, se borró o es de una generación vieja). */
export function agentIndex(t: AgentTable, id: number): number {
  if (id < 0) return -1;
  const slot = id & SLOT_MASK;
  if (slot >= t.capacity) return -1;
  const idx = t.slotToIndex[slot] ?? -1;
  if (idx < 0 || t.indexToId[idx] !== id) return -1;
  return idx;
}

/** Da de alta un agente en (x, y) con el resto de campos a cero. Devuelve su id, o NO_AGENT si la tabla está llena. */
export function spawnAgent(t: AgentTable, kind: number, x: number, y: number): number {
  if (t.count === t.capacity) return NO_AGENT;
  const slot = t.freeSlots[--t.freeTop] ?? 0;
  // Lo que queda por encima de freeTop vuelve al valor de createAgentTable: memoria canónica (igual a lo cargado).
  t.freeSlots[t.freeTop] = t.capacity - 1 - t.freeTop;
  const idx = t.count++;
  const id = (t.gen[slot] ?? 0) * SLOT_SPAN + slot;
  t.slotToIndex[slot] = idx;
  t.indexToId[idx] = id;
  t.x[idx] = x;
  t.y[idx] = y;
  t.vx[idx] = 0;
  t.vy[idx] = 0;
  t.state[idx] = 0;
  t.kind[idx] = kind;
  t.memX[idx] = 0;
  t.memY[idx] = 0;
  t.memT[idx] = 0;
  t.memC[idx] = 0;
  t.timer[idx] = 0;
  t.hold[idx] = 0;
  t.calm[idx] = 0;
  t.burn[idx] = 0;
  t.burnC[idx] = 0;
  return id;
}

/** Borra el agente `id` moviendo la última fila a su hueco. Devuelve false si el id no existe. */
export function removeAgent(t: AgentTable, id: number): boolean {
  const idx = agentIndex(t, id);
  if (idx < 0) return false;
  const last = t.count - 1;
  if (idx !== last) {
    const moved = t.indexToId[last] ?? NO_AGENT;
    t.x[idx] = t.x[last] ?? 0;
    t.y[idx] = t.y[last] ?? 0;
    t.vx[idx] = t.vx[last] ?? 0;
    t.vy[idx] = t.vy[last] ?? 0;
    t.state[idx] = t.state[last] ?? 0;
    t.kind[idx] = t.kind[last] ?? 0;
    t.memX[idx] = t.memX[last] ?? 0;
    t.memY[idx] = t.memY[last] ?? 0;
    t.memT[idx] = t.memT[last] ?? 0;
    t.memC[idx] = t.memC[last] ?? 0;
    t.timer[idx] = t.timer[last] ?? 0;
    t.hold[idx] = t.hold[last] ?? 0;
    t.calm[idx] = t.calm[last] ?? 0;
    t.burn[idx] = t.burn[last] ?? 0;
    t.burnC[idx] = t.burnC[last] ?? 0;
    t.indexToId[idx] = moved;
    t.slotToIndex[moved & SLOT_MASK] = idx;
  }
  // La fila que queda libre se pone a cero: memoria canónica (igual a lo cargado).
  t.x[last] = 0;
  t.y[last] = 0;
  t.vx[last] = 0;
  t.vy[last] = 0;
  t.state[last] = 0;
  t.kind[last] = 0;
  t.memX[last] = 0;
  t.memY[last] = 0;
  t.memT[last] = 0;
  t.memC[last] = 0;
  t.timer[last] = 0;
  t.hold[last] = 0;
  t.calm[last] = 0;
  t.burn[last] = 0;
  t.burnC[last] = 0;
  t.indexToId[last] = NO_AGENT;
  const slot = id & SLOT_MASK;
  t.slotToIndex[slot] = -1;
  t.gen[slot] = ((t.gen[slot] ?? 0) + 1) & GEN_MASK;
  t.freeSlots[t.freeTop++] = slot;
  t.count = last;
  return true;
}
