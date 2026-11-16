// Lectura cualitativa del tile al que apunta el botón: fase del cultivo y lo que le falta, sin números.
// Solo traduce los flags del snapshot; las reglas (fases, sed, pasándose) las decide la sim.
import type { Content, Translate } from '@barbecho/content';
import { FARM_FLAG, NODE_CROP } from '@barbecho/sim';

/** Bits de los flags que cambian lo que se lee. */
const SHOWN = FARM_FLAG.stageMask | FARM_FLAG.thirsty | FARM_FLAG.soggy | FARM_FLAG.withered | FARM_FLAG.overripe;

/** Firma de lo que se mostraría: si no cambia, el texto tampoco (evita reescribirlo a 60 fps). */
export function cropStateSig(crop: number, flags: number): number {
  return crop === 0 && (flags & FARM_FLAG.withered) === 0 ? 0 : (crop << 8) | (flags & SHOWN) | 0x10000;
}

/** «tomate: creciendo, con sed», «restos secos» o '' si el tile no tiene cultivo ni restos. */
export function cropState(crop: number, flags: number, content: Content, t: Translate): string {
  if (crop === 0) return (flags & FARM_FLAG.withered) !== 0 ? t('ui.crop.remains') : '';
  if (crop === NODE_CROP) return t('ui.crop.node');
  const id = content.cropOrder[crop - 1];
  const nameKey = id === undefined ? undefined : content.crops[id]?.nameKey;
  if (nameKey === undefined) return '';
  const stage = flags & FARM_FLAG.stageMask;
  const stageText = t(
    stage === 3 && (flags & FARM_FLAG.overripe) !== 0 ? 'ui.crop.stage.overripe' : `ui.crop.stage.${stage}`,
  );
  const need =
    (flags & FARM_FLAG.thirsty) !== 0
      ? 'ui.crop.need.thirsty'
      : (flags & FARM_FLAG.soggy) !== 0
        ? 'ui.crop.need.soggy'
        : null;
  const name = t(nameKey);
  return need === null
    ? t('ui.crop.state', { crop: name, stage: stageText })
    : t('ui.crop.state.need', { crop: name, stage: stageText, need: t(need) });
}
