// Bytes 28–31 de la cabecera del snapshot (v8): el estado de combate del jugador que el render y el input leen.
import type { Content } from '@barbecho/content';
import { NO_AGENT } from '../world/agents';
import type { World } from '../world/world';

/** Bits del byte del jugador: agarrado por un zombie, pierna herida (cojea), esquive en curso. */
export const PLAYER_FLAG = { grabbed: 1 << 0, wounded: 1 << 1, dodging: 1 << 2 } as const;

/** Lo que rellena `readPlayer`; los campos viven en el SnapshotFrame. */
export type PlayerView = { playerFlags: number; stamina: number; exposure: number; grabTaps: number };

export function writePlayer(view: DataView, world: World, content: Content): void {
  const p = world.player;
  const flags =
    (p.grabbedBy !== NO_AGENT ? PLAYER_FLAG.grabbed : 0) |
    (p.wound !== 0 ? PLAYER_FLAG.wounded : 0) |
    (world.tick < p.dodgeUntil ? PLAYER_FLAG.dodging : 0);
  view.setUint8(28, flags);
  view.setUint8(29, Math.max(0, Math.min(255, Math.round((p.stamina / content.combat.stamina.max) * 255))));
  view.setUint8(30, Math.max(0, Math.min(255, Math.round(p.exposure * 255))));
  view.setUint8(31, Math.min(255, p.grabTaps));
}

export function readPlayer(view: DataView, out: PlayerView): void {
  out.playerFlags = view.getUint8(28);
  out.stamina = view.getUint8(29);
  out.exposure = view.getUint8(30);
  out.grabTaps = view.getUint8(31);
}
