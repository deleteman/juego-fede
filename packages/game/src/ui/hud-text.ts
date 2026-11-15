// Textos del HUD a partir del snapshot y el calendario. Puro: se prueba sin Phaser.
import { SEASONS, WIND_DIRS, type Content, type Translate } from '@barbecho/content';
import { calendarAt, createCalendar, SNAP_FLAG, type SnapshotFrame } from '@barbecho/sim';

const cal = createCalendar();

export type HudText = { clock: string; weather: string; coins: string };

export function hudText(frame: Readonly<SnapshotFrame>, content: Content, t: Translate): HudText {
  calendarAt(frame.tick, content.config, cal);
  const minutes = Math.floor(cal.hour * 60);
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const season = t(`season.${SEASONS[cal.season] ?? 'spring'}.name`);
  const sky = (frame.flags & SNAP_FLAG.raining) !== 0 ? t('ui.weather.rain') : t('ui.weather.clear');
  const wind = t(`wind.${WIND_DIRS[frame.windDir] ?? 'n'}.name`);
  return {
    clock: t('ui.hud.clock', { day: cal.day + 1, season, time }),
    weather: t('ui.hud.weather', { sky, wind }),
    coins: String(frame.coins),
  };
}
