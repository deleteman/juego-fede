// Cola anillo de los eventos `combat.*` que llegan del worker, para que World dispare sus efectos en el
// siguiente frame. Preasignada: guardar o vaciar no crea objetos. Solo traduce lo que dice el evento
// (arma, tile); qué pasó lo decidió la sim.
import {
  BURN_EVENTS,
  COMBAT_EVENTS,
  GRAB_EVENTS,
  SITE_EVENTS,
  TREE_EVENTS,
  WHISTLE_EVENTS,
  type SimEvent,
} from '@barbecho/sim';

export const CFX = {
  stunned: 0,
  downed: 1,
  killed: 2,
  dodged: 3,
  grabbed: 4,
  released: 5,
  bitten: 6,
  landed: 7,
  /** Hachazo a un árbol que aguanta. */
  chopped: 8,
  /** El árbol cae. */
  felled: 9,
  /** El jugador silba: ondas desde donde está. */
  whistled: 10,
  /** Un zombie pisa el fuego y se prende. */
  ignited: 11,
  /** Un zombie en llamas se consume. */
  burned: 12,
  /** La lluvia apaga a un zombie en llamas. */
  doused: 13,
  /** Golpe en un solar (leña o martillazo): polvo y astillas. */
  hammered: 14,
  /** Etapa de un solar terminada (o el solar en pie). */
  raised: 15,
} as const;
export type CombatFxKind = (typeof CFX)[keyof typeof CFX];

/** Sin tile en el evento (soltarse): el efecto va donde esté el jugador. */
export const AT_PLAYER = -1;
/** Sin arma en el evento. */
export const NO_WEAPON = -1;

export type CombatEntry = { kind: CombatFxKind; weapon: number; tile: number };

/** De un evento de la sim a (efecto, arma, tile), o null si no lleva efecto de combate. */
export function decodeCombat(e: Readonly<SimEvent>, out: CombatEntry): boolean {
  const a = e.actors;
  switch (e.type) {
    case COMBAT_EVENTS.stunned:
    case COMBAT_EVENTS.downed:
    case COMBAT_EVENTS.killed:
      out.kind =
        e.type === COMBAT_EVENTS.stunned ? CFX.stunned : e.type === COMBAT_EVENTS.downed ? CFX.downed : CFX.killed;
      out.weapon = a[0] ?? NO_WEAPON;
      out.tile = a[2] ?? AT_PLAYER;
      return true;
    case COMBAT_EVENTS.landed:
      out.kind = CFX.landed;
      out.weapon = a[0] ?? NO_WEAPON;
      out.tile = a[1] ?? AT_PLAYER;
      return true;
    case COMBAT_EVENTS.dodged:
      out.kind = CFX.dodged;
      out.weapon = NO_WEAPON;
      out.tile = a[0] ?? AT_PLAYER;
      return true;
    case GRAB_EVENTS.grabbed:
    case GRAB_EVENTS.bitten:
      out.kind = e.type === GRAB_EVENTS.grabbed ? CFX.grabbed : CFX.bitten;
      out.weapon = NO_WEAPON;
      out.tile = a[1] ?? AT_PLAYER;
      return true;
    case TREE_EVENTS.hit:
    case TREE_EVENTS.felled:
      out.kind = e.type === TREE_EVENTS.hit ? CFX.chopped : CFX.felled;
      out.weapon = NO_WEAPON;
      out.tile = a[0] ?? AT_PLAYER;
      return true;
    case SITE_EVENTS.supplied:
    case SITE_EVENTS.hit:
    case SITE_EVENTS.stage:
    case SITE_EVENTS.built:
      out.kind = e.type === SITE_EVENTS.stage || e.type === SITE_EVENTS.built ? CFX.raised : CFX.hammered;
      out.weapon = NO_WEAPON;
      out.tile = a[3] ?? AT_PLAYER;
      return true;
    case WHISTLE_EVENTS.whistled:
      out.kind = CFX.whistled;
      out.weapon = NO_WEAPON;
      out.tile = AT_PLAYER;
      return true;
    case BURN_EVENTS.ignited:
    case BURN_EVENTS.burned:
    case BURN_EVENTS.doused:
      out.kind = e.type === BURN_EVENTS.ignited ? CFX.ignited : e.type === BURN_EVENTS.burned ? CFX.burned : CFX.doused;
      out.weapon = NO_WEAPON;
      out.tile = a[1] ?? AT_PLAYER;
      return true;
    case GRAB_EVENTS.released:
      out.kind = CFX.released;
      out.weapon = NO_WEAPON;
      out.tile = AT_PLAYER;
      return true;
    default:
      return false;
  }
}

export type CombatQueue = {
  push(e: Readonly<SimEvent>): void;
  /** Saca la entrada más antigua en `out`; false si la cola está vacía. */
  pop(out: CombatEntry): boolean;
};

/** Al llenarse se descarta lo más viejo: un efecto perdido no cambia nada del juego. */
export function createCombatQueue(size = 32): CombatQueue {
  const kind = new Uint8Array(size);
  const weapon = new Int16Array(size);
  const tile = new Int32Array(size);
  const scratch: CombatEntry = { kind: CFX.stunned, weapon: NO_WEAPON, tile: AT_PLAYER };
  let head = 0;
  let count = 0;
  return {
    push(e) {
      if (!decodeCombat(e, scratch)) return;
      const i = (head + count) % size;
      kind[i] = scratch.kind;
      weapon[i] = scratch.weapon;
      tile[i] = scratch.tile;
      if (count < size) count++;
      else head = (head + 1) % size;
    },
    pop(out) {
      if (count === 0) return false;
      out.kind = (kind[head] ?? 0) as CombatFxKind;
      out.weapon = weapon[head] ?? NO_WEAPON;
      out.tile = tile[head] ?? AT_PLAYER;
      head = (head + 1) % size;
      count--;
      return true;
    },
  };
}
