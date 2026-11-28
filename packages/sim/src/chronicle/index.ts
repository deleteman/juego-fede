// Registro de plantillas: cada sistema aporta las de sus eventos.
import type { ChronicleTemplate } from './template';
import { BUILD_TEMPLATES } from './templates/build';
import { COMBAT_TEMPLATES } from './templates/combat';
import { FARM_TEMPLATES } from './templates/farm';
import { FIRE_TEMPLATES } from './templates/fire';
import { LIFE_TEMPLATES } from './templates/life';
import { MYCELIUM_TEMPLATES } from './templates/mycelium';
import { PROCESSING_TEMPLATES } from './templates/processing';
import { STORAGE_TEMPLATES } from './templates/storage';
import { TRAP_TEMPLATES } from './templates/traps';
import { CORPSE_TEMPLATES } from './templates/corpses';
import { WEATHER_TEMPLATES } from './templates/weather';
import { ZOMBIE_TEMPLATES } from './templates/zombies';

export type { ChronicleLine, ChronicleParam, ChronicleTemplate } from './template';

export const CHRONICLE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  ...WEATHER_TEMPLATES,
  ...FARM_TEMPLATES,
  ...STORAGE_TEMPLATES,
  ...PROCESSING_TEMPLATES,
  ...LIFE_TEMPLATES,
  ...ZOMBIE_TEMPLATES,
  ...MYCELIUM_TEMPLATES,
  ...FIRE_TEMPLATES,
  ...COMBAT_TEMPLATES,
  ...BUILD_TEMPLATES,
  ...TRAP_TEMPLATES,
  ...CORPSE_TEMPLATES,
};
