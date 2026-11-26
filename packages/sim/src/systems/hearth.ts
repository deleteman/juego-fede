// El hogar: prende de noche cuando el jugador entra en una casa en pie (despierto o dormido). La ventana da luz (los
// zombies que la ven acuden, zombies-hearth.ts) y la chimenea suelta humo, que deja olor y viaja con el viento
// (fields). Al salir quedan las brasas: sigue ardiendo `embersHours` y se apaga entonces o al amanecer, lo que llegue
// antes; así la casa se ve encendida desde fuera. Sin coste de leña por ahora.
// Toca: rest y sites (refugio y casa en pie), fields (luz y olor), zombies (la ventana atrae) y la Crónica.
import type { TickCtx } from '../tick';
import { addLight, depositSmell, removeLight } from '../world/fields';
import { insideSite, isBuilt, siteDef } from '../world/sites';
import { NO_EVENT, type World } from '../world/world';
import { isNight } from './rest';

/** actors: [solar]; `hearth.out` tiene de causa su `hearth.lit`. */
export const HEARTH_EVENTS = { lit: 'hearth.lit', out: 'hearth.out' } as const;

export function updateHearth(world: World, ctx: TickCtx): void {
  const s = world.sites;
  const content = ctx.content;
  const night = isNight(world.tick, ctx);
  const inside = night ? insideSite(s, content, Math.floor(world.player.x) | 0, Math.floor(world.player.y) | 0) : -1;
  const perHour = content.config.ticksPerDay / 24;
  for (let k = 0; k < s.hearth.length; k++) {
    const def = siteDef(content, k);
    let lit = s.hearth[k] ?? NO_EVENT;
    const built = def !== undefined && isBuilt(def, s.stage[k] ?? 0);
    if (lit !== NO_EVENT && (!night || !built || world.tick >= (s.hearthUntil[k] ?? 0))) {
      putOut(world, ctx, k, lit);
      lit = NO_EVENT;
    }
    if (def === undefined || !built) continue;
    if (k === inside) {
      if (lit === NO_EVENT) {
        lit = ctx.emit({ type: HEARTH_EVENTS.lit, actors: [k], cause: null });
        s.hearth[k] = lit;
        const [wx, wy] = def.window;
        addLight(world.fields, wx + 0.5, wy + 0.5, def.hearth.light, def.hearth.radius, lit);
      }
      // Mientras está dentro, las brasas siempre duran lo mismo desde ahora.
      s.hearthUntil[k] = world.tick + Math.round(def.hearth.embersHours * perHour);
    }
    if (lit !== NO_EVENT) {
      depositSmell(world.fields, def.chimney[0] + 0.5, def.chimney[1] + 0.5, def.hearth.smellPerHour / perHour);
    }
  }
}

function putOut(world: World, ctx: TickCtx, k: number, lit: number): void {
  const f = world.fields;
  for (let i = 0; i < f.lightCount; i++) {
    if (f.lightCause[i] !== lit) continue;
    removeLight(f, i);
    break;
  }
  world.sites.hearth[k] = NO_EVENT;
  ctx.emit({ type: HEARTH_EVENTS.out, actors: [k], cause: lit });
}
