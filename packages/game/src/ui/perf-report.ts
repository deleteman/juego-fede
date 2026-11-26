// Grabación de rendimiento de N segundos para medir en el teléfono sin USB.
// Termina en un texto con la fila lista para docs/PERF-BUDGETS.md. Sin Phaser; sin asignaciones por frame.

/** Frames que caben en la grabación (60 s a 120 fps, con margen). */
const MAX_FRAMES = 8192;
/** Muestras de la sim: llega una por segundo. */
const MAX_TICKS = 256;

export type PerfMeta = {
  date: string;
  commit: string;
  device: string;
  screen: string;
  memoryMb: number | null;
};

/** Lo que la sonda de render deja de cada frame (render-probe.ts). */
export type FrameProbe = {
  renderMs: number;
  drawCalls: number;
  /** ms entre el PRE_RENDER y el RENDER de cada escena; el resto del frame es renderMs − ambas. */
  worldMs: number;
  uiMs: number;
  /** Llamadas a texImage2D / texSubImage2D: texturas que se suben a la GPU en el frame. */
  uploads: number;
};

export type PerfRecorder = {
  readonly durationMs: number;
  start(now: number): void;
  /** true mientras graba. */
  recording(now: number): boolean;
  /** Segundos que quedan (redondeado hacia arriba); 0 si no graba. */
  remaining(now: number): number;
  frame(frameMs: number, probe: Readonly<FrameProbe>): void;
  /** Una muestra por mensaje `stats` del worker (media y máximo del último segundo). */
  tick(avgMs: number, maxMs: number): void;
  report(meta: PerfMeta): string;
};

function pct(values: Float64Array, n: number, p: number): number {
  if (n === 0) return 0;
  const sorted = values.slice(0, n).sort();
  return sorted[Math.min(n - 1, Math.floor(p * n))] ?? 0;
}

export function createPerfRecorder(durationMs = 60_000): PerfRecorder {
  const frameMs = new Float64Array(MAX_FRAMES);
  const renderMs = new Float64Array(MAX_FRAMES);
  const worldMs = new Float64Array(MAX_FRAMES);
  const uiMs = new Float64Array(MAX_FRAMES);
  const restMs = new Float64Array(MAX_FRAMES);
  const uploads = new Float64Array(MAX_FRAMES);
  const tickAvg = new Float64Array(MAX_TICKS);
  const tickMax = new Float64Array(MAX_TICKS);
  let frames = 0;
  let ticks = 0;
  let drawMax = 0;
  let startedAt = -Infinity;
  let active = false;

  return {
    durationMs,
    start(now) {
      frames = 0;
      ticks = 0;
      drawMax = 0;
      startedAt = now;
      active = true;
    },
    recording(now) {
      if (active && now - startedAt >= durationMs) active = false;
      return active;
    },
    remaining(now) {
      return active ? Math.max(0, Math.ceil((durationMs - (now - startedAt)) / 1000)) : 0;
    },
    frame(f, p) {
      if (!active || frames >= MAX_FRAMES) return;
      frameMs[frames] = f;
      renderMs[frames] = p.renderMs;
      worldMs[frames] = p.worldMs;
      uiMs[frames] = p.uiMs;
      restMs[frames] = Math.max(0, p.renderMs - p.worldMs - p.uiMs);
      uploads[frames] = p.uploads;
      frames++;
      if (p.drawCalls > drawMax) drawMax = p.drawCalls;
    },
    tick(avg, max) {
      if (!active || ticks >= MAX_TICKS) return;
      tickAvg[ticks] = avg;
      tickMax[ticks] = max;
      ticks++;
    },
    report(meta) {
      const f2 = (n: number): string => n.toFixed(2);
      const frameP50 = pct(frameMs, frames, 0.5);
      const fps = frameP50 > 0 ? 1000 / frameP50 : 0;
      const tick = `${f2(pct(tickAvg, ticks, 0.5))} / ${f2(pct(tickMax, ticks, 0.95))}`;
      const render = f2(pct(renderMs, frames, 0.95));
      const mem = meta.memoryMb === null ? '—' : `${meta.memoryMb.toFixed(0)} MB`;
      const notes = `fps p50 ${fps.toFixed(0)} · frame p95 ${f2(pct(frameMs, frames, 0.95))} ms · ${meta.screen}`;
      return [
        `Barbecho · informe de rendimiento (${(durationMs / 1000).toFixed(0)} s, ${frames} frames, ${ticks} muestras de sim)`,
        `Tick: p50 de medias por segundo / p95 de máximos por segundo. Render: p95.`,
        `| ${meta.date} | ${meta.commit} | ${meta.device} | ${tick} | ${render} | ${drawMax} | ${mem} | ${notes} |`,
        `Desglose del render (p50 / p95): World ${f2(pct(worldMs, frames, 0.5))} / ${f2(pct(worldMs, frames, 0.95))} ms · ` +
          `UI ${f2(pct(uiMs, frames, 0.5))} / ${f2(pct(uiMs, frames, 0.95))} ms · ` +
          `resto ${f2(pct(restMs, frames, 0.5))} / ${f2(pct(restMs, frames, 0.95))} ms · ` +
          `subidas a GPU ${pct(uploads, frames, 0.5)} / ${pct(uploads, frames, 0.95)} por frame`,
      ].join('\n');
    },
  };
}

/** Modelo de teléfono a partir del user agent de la WebView de Android; si no, el UA recortado. */
export function deviceName(userAgent: string): string {
  const android = /Android ([\d.]+); ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(userAgent);
  if (android !== null) return `${android[2]?.trim() ?? '?'} (Android ${android[1] ?? '?'})`;
  return userAgent.slice(0, 60);
}
