// Servicios compartidos entre escenas, creados una vez en main.ts y pasados por constructor.
import type { Translate } from '@barbecho/content';
import type { Describe } from '@barbecho/sim';
import type { SimClient } from './bridge/client';
import type { OrientationControl } from './platform/orientation';
import type { FieldMode } from './render/fields-read';
import type { CombatQueue } from './render/fx/combat-queue';
import type { TrapQueue } from './render/fx/trap-queue';
import type { RenderProbe } from './render/render-probe';
import type { BuildState } from './ui/build-mode/model';
import type { Feed } from './ui/feed';
import type { FrameStats } from './ui/frame-stats';
import type { PerfRecorder } from './ui/perf-report';

export type App = {
  readonly client: SimClient;
  readonly frameStats: FrameStats;
  readonly probe: RenderProbe;
  /** Grabación de 60 s para el informe de rendimiento (overlay → "medir"). */
  readonly perf: PerfRecorder;
  /** Cada escena pide su orientación al arrancar (World: horizontal). */
  readonly orientation: OrientationControl;
  readonly devTools: boolean;
  /** Commit del build (VITE_COMMIT) o 'dev'. */
  readonly commit: string;
  /** Traductor del idioma elegido (navigator.languages → content.i18n). */
  readonly t: Translate;
  /** Texto de un evento para la Crónica del HUD. */
  readonly describe: Describe;
  readonly feed: Feed;
  /**
   * A qué apunta el botón contextual; lo escribe la UI y lo dibuja World. (x, y) es un punto en tiles: el centro
   * del tile enganchado o, con `agent`, los pies del zombie enganchado. (fx, fy) es hacia dónde mira el jugador.
   */
  readonly target: { x: number; y: number; visible: boolean; agent: boolean; fx: number; fy: number };
  /** Punto de impacto al apuntar un arma a distancia (en tiles, con decimales); lo escribe la UI y lo dibuja World. */
  readonly aim: { x: number; y: number; active: boolean };
  /** Eventos `combat.*` del worker pendientes de efecto; los vacía World (render/fx/combat-fx.ts). */
  readonly combat: CombatQueue;
  /** Eventos `trap.*` del worker pendientes de efecto; los vacía World (render/fx/trap-fx.ts). */
  readonly traps: TrapQueue;
  /** Modo montar trampas: lo escribe la UI y lo dibuja World (render/build-overlay.ts). */
  readonly build: BuildState;
  /** Último rechazo de una orden de trampa (`trap.rejected`), traducido; `version` sube con cada uno. */
  readonly buildNotice: { text: string; version: number };
  /** Overlay de campos del debug: la UI escribe el campo, World pinta y devuelve su máximo crudo. */
  readonly fieldsOverlay: { mode: FieldMode; max: number };
};

/** Resolución base (ADR 0001 / reglas de game): no cambiar sin ADR. */
export const BASE_WIDTH = 480;
export const BASE_HEIGHT = 270;
export const TILE = 16;

export const SCENES = { boot: 'boot', preload: 'preload', world: 'world', ui: 'ui' } as const;
