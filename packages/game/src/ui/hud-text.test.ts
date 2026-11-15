import { CONTENT, createTranslator } from '@barbecho/content';
import { createFrame, SNAP_FLAG } from '@barbecho/sim';
import { describe, expect, it } from 'vitest';
import { hudText } from './hud-text';

const t = createTranslator(CONTENT, 'es');

describe('hud-text', () => {
  it('escribe día, estación y hora desde el tick', () => {
    const frame = createFrame(1, 1);
    const { ticksPerDay, daysPerSeason } = CONTENT.config;
    frame.tick = ticksPerDay * (daysPerSeason + 2) + ticksPerDay / 2;
    expect(hudText(frame, CONTENT, t).clock).toBe(`Día ${daysPerSeason + 3} · verano · 12:00`);
  });

  it('escribe el clima con la lluvia y el viento del snapshot', () => {
    const frame = createFrame(1, 1);
    frame.flags = SNAP_FLAG.raining;
    frame.windDir = 6;
    frame.coins = 17;
    const h = hudText(frame, CONTENT, t);
    expect([h.weather, h.coins]).toEqual(['lluvia · viento del oeste', '17']);
  });
});
