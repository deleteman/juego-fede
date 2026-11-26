import { describe, expect, it } from 'vitest';
import { createPerfRecorder, deviceName, type FrameProbe, type PerfMeta } from './perf-report';

const probe = (renderMs: number, drawCalls: number, worldMs = 0, uiMs = 0, uploads = 0): FrameProbe => ({
  renderMs,
  drawCalls,
  worldMs,
  uiMs,
  uploads,
});

const META: PerfMeta = { date: '2026-11-14', commit: 'abc1234', device: 'Pixel 7', screen: '2400×1080', memoryMb: 85 };

describe('perf-report', () => {
  it('no registra nada cuando no se ha empezado a grabar', () => {
    const rec = createPerfRecorder(1000);
    rec.frame(16, probe(2, 10));
    expect(rec.report(META)).toContain('0 frames');
  });

  it('deja de grabar cuando pasa la duración', () => {
    const rec = createPerfRecorder(1000);
    rec.start(0);
    expect(rec.recording(500)).toBe(true);
    expect(rec.remaining(500)).toBe(1);
    expect(rec.recording(1000)).toBe(false);
    expect(rec.remaining(1000)).toBe(0);
  });

  it('escribe la fila de PERF-BUDGETS con percentiles cuando hay muestras', () => {
    const rec = createPerfRecorder(1000);
    rec.start(0);
    for (let i = 0; i < 100; i++) rec.frame(i < 95 ? 16 : 40, probe(i < 95 ? 2 : 8, i === 50 ? 31 : 12));
    for (let i = 0; i < 10; i++) rec.tick(0.5, i < 9 ? 1 : 3);
    const row = rec.report(META).split('\n')[2];
    expect(row).toBe(
      '| 2026-11-14 | abc1234 | Pixel 7 | 0.50 / 3.00 | 8.00 | 31 | 85 MB | fps p50 63 · frame p95 40.00 ms · 2400×1080 |',
    );
  });
});

describe('perf-report desglose', () => {
  it('reparte el render entre World, UI y el resto cuando la sonda trae las escenas', () => {
    const rec = createPerfRecorder(1000);
    rec.start(0);
    for (let i = 0; i < 100; i++) rec.frame(16, i < 95 ? probe(10, 30, 6, 1, 2) : probe(20, 30, 12, 2, 9));
    expect(rec.report(META).split('\n')[3]).toBe(
      'Desglose del render (p50 / p95): World 6.00 / 12.00 ms · UI 1.00 / 2.00 ms · resto 3.00 / 6.00 ms · subidas a GPU 2 / 9 por frame',
    );
  });
});

describe('deviceName', () => {
  it('saca el modelo cuando el UA es de una WebView de Android', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 14; SM-A536B Build/UP1A.231005.007; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
    expect(deviceName(ua)).toBe('SM-A536B (Android 14)');
  });

  it('saca el modelo cuando el UA no trae Build', () => {
    expect(deviceName('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36')).toBe('Pixel 7 (Android 13)');
  });
});
