// Crónica del calendario y el clima.
import { SEASONS, WIND_DIRS } from '@barbecho/content';
import { WEATHER_EVENTS } from '../../systems/weather';
import type { ChronicleTemplate } from '../template';

export const WEATHER_TEMPLATES: Readonly<Record<string, ChronicleTemplate>> = {
  [WEATHER_EVENTS.dawn]: (e) => ({ key: 'chronicle.day.dawn', params: { day: e.actors[0] ?? 0 } }),
  [WEATHER_EVENTS.dusk]: () => ({ key: 'chronicle.day.dusk', params: {} }),
  [WEATHER_EVENTS.season]: (e) => ({
    key: 'chronicle.season.start',
    params: { season: { key: `season.${SEASONS[e.actors[0] ?? 0] ?? 'spring'}.definite` } },
  }),
  [WEATHER_EVENTS.rainStart]: () => ({ key: 'chronicle.rain.start', params: {} }),
  [WEATHER_EVENTS.rainStop]: () => ({ key: 'chronicle.rain.stop', params: {} }),
  [WEATHER_EVENTS.wind]: (e) => ({
    key: 'chronicle.wind.change',
    params: { dir: { key: `wind.${WIND_DIRS[e.actors[0] ?? 0] ?? 'n'}.name` } },
  }),
};
