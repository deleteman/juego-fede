// Registro de plantillas: cada sistema aporta las de sus eventos.
import type { ChronicleTemplate } from './template';
import { FARM_TEMPLATES } from './templates/farm';
import { STORAGE_TEMPLATES } from './templates/storage';
import { WEATHER_TEMPLATES } from './templates/weather';

export type { ChronicleLine, ChronicleParam, ChronicleTemplate } from './template';

export const CHRONICLE_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  ...WEATHER_TEMPLATES,
  ...FARM_TEMPLATES,
  ...STORAGE_TEMPLATES,
};
