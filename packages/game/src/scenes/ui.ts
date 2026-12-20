import { PLAYER_FLAG } from '@barbecho/sim';
import * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, SCENES, type App } from '../app';
import { moveIntent } from '../bridge/commands';
import { swipeDir } from '../input/gestures';
import { intentChanged, keysVector, STICK_RADIUS, stickVector, type Vec } from '../input/stick';
import type { WorkerStats } from '../bridge/protocol';
import { shareText } from '../platform/share';
import { createActions, type Actions } from '../ui/actions';
import { createFrameSummary } from '../ui/frame-stats';
import { createHud, type Hud } from '../ui/hud';
import { createWeaponChip, type WeaponChip } from '../ui/weapon-chip';
import { createWhistleButton, type WhistleButton } from '../ui/whistle-button';
import { createBuildButton, type BuildButton } from '../ui/build-button';
import { createBuildMode, type BuildMode } from '../ui/build-mode/build-mode';
import { createNodesSummary, nodesLine, summarizeNodes } from '../ui/nodes-debug';
import { FIELD_MODE, fieldLine, nextFieldMode } from '../render/fields-read';
import { deviceName } from '../ui/perf-report';
import { createFontSample } from '../ui/kit/font-sample';

const BUTTON = { x: BASE_WIDTH - 44, y: BASE_HEIGHT - 44, r: 22 } as const;
/** Silbar: pequeño, pegado al borde derecho y por encima de la etiqueta del botón contextual. */
const WHISTLE = { x: BASE_WIDTH - 20, y: BUTTON.y - 66, r: 13 } as const;
/** Montar: del mismo tamaño que silbar, justo encima. */
const BUILD = { x: WHISTLE.x, y: WHISTLE.y - 30, r: 13 } as const;
const DEBUG_REFRESH_MS = 500;

type Keys = Record<'w' | 'a' | 's' | 'd' | 'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

/**
 * Controles táctiles propios y overlay de debug. Solo despacha comandos; no decide nada del juego.
 * Mitad izquierda: joystick. Mitad derecha: botón contextual, selector de arma, silbar y swipe para esquivar.
 * Agarrado, cualquier toque forcejea.
 */
export class UiScene extends Phaser.Scene {
  private readonly intent: Vec = { x: 0, y: 0 };
  private readonly sent: Vec = { x: 0, y: 0 };
  private readonly summary = createFrameSummary();
  private readonly nodes = createNodesSummary();
  private stickPointer: number | null = null;
  private stickOrigin: Vec = { x: 0, y: 0 };
  /** Dedo de un posible swipe en la mitad derecha: dónde y cuándo empezó. */
  private swipePointer: number | null = null;
  private readonly swipeStart = { x: 0, y: 0, at: 0 };
  private readonly dodgeDir: Vec = { x: 0, y: 0 };
  private chip!: WeaponChip;
  private whistle!: WhistleButton;
  private buildButton!: BuildButton;
  private build!: BuildMode;
  private readonly down = new Set<number>();
  private keys: Keys | null = null;
  private base!: Phaser.GameObjects.Arc;
  private knob!: Phaser.GameObjects.Arc;
  private actions!: Actions;
  private debug!: Phaser.GameObjects.Text;
  private measure!: Phaser.GameObjects.Text;
  private lastDebug = 0;
  private hud!: Hud;
  private lastStats: WorkerStats | null = null;
  private wasRecording = false;
  /** Segundos restantes mostrados, o -1 (sin informe) / -2 (con informe); NaN fuerza el primer pintado. */
  private measureLabel = NaN;
  /** Último informe: se queda en el overlay por si compartir falla (sirve una captura). */
  private lastReport = '';

  constructor(private readonly app: App) {
    super(SCENES.ui);
  }

  create(): void {
    this.hud = createHud(this, this.app);
    this.base = this.add.circle(0, 0, STICK_RADIUS, 0xffffff, 0.12).setVisible(false);
    this.knob = this.add.circle(0, 0, 9, 0xffffff, 0.35).setVisible(false);
    this.chip = createWeaponChip(this, this.app, BUTTON);
    this.actions = createActions(this, this.app, BUTTON, this.chip);
    this.whistle = createWhistleButton(this, this.app, WHISTLE);
    this.buildButton = createBuildButton(this, BUILD);
    this.build = createBuildMode(this, this.app);
    this.debug = this.add
      .text(4, 4, '', { fontFamily: 'monospace', fontSize: '8px', color: '#cfc6b8', backgroundColor: '#00000088' })
      .setVisible(false);
    this.measure = this.add
      .text(4, 76, '', { fontFamily: 'monospace', fontSize: '8px', color: '#ffe9a8', backgroundColor: '#000000cc' })
      .setPadding(4, 3, 4, 3)
      .setWordWrapWidth(BASE_WIDTH - 16)
      .setVisible(false);

    // `?fonttest=1` (solo devTools): muestra de la fuente pixel colocada por el layout (ADR 0006).
    if (this.app.devTools && new URLSearchParams(location.search).has('fonttest'))
      createFontSample(this, 8, 8, BASE_WIDTH - 16, BASE_HEIGHT - 16);

    this.input.addPointer(2); // tres dedos para el overlay
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);

    const kb = this.input.keyboard;
    if (kb !== null) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = {
        w: kb.addKey(K.W),
        a: kb.addKey(K.A),
        s: kb.addKey(K.S),
        d: kb.addKey(K.D),
        up: kb.addKey(K.UP),
        down: kb.addKey(K.DOWN),
        left: kb.addKey(K.LEFT),
        right: kb.addKey(K.RIGHT),
      };
      kb.addKey(K.F3).on('down', this.toggleDebug);
      kb.addKey(K.F4).on('down', this.cycleField);
      kb.addKey(K.E).on('down', () => {
        if (!this.build.open) this.actions.press();
      });
      kb.addKey(K.ESC).on('down', () => (this.build.open ? this.build.toggle() : this.actions.close()));
      kb.addKey(K.B).on('down', () => this.build.toggle());
      kb.addKey(K.Q).on('down', () => this.chip.next());
      kb.addKey(K.T).on('down', () => this.actions.throwAhead());
      kb.addKey(K.F).on('down', () => this.whistle.press());
      kb.addKey(K.SHIFT).on('down', () => this.dodge(this.intent.x, this.intent.y));
    }
  }

  private readonly onDown = (p: Phaser.Input.Pointer): void => {
    this.down.add(p.id);
    if (this.down.size >= 3) this.toggleDebug();
    if (this.debug.visible && this.debug.getBounds().contains(p.x, p.y)) {
      this.cycleField();
      return;
    }
    if (this.measure.visible && this.measure.getBounds().contains(p.x, p.y)) {
      if (!this.app.perf.recording(performance.now())) this.app.perf.start(performance.now());
      return;
    }
    if (this.buildButton.hit(p.x, p.y) && !this.actions.blocking) {
      this.build.toggle();
      return;
    }
    // Con el modo montar abierto el botón contextual no golpea: los toques van a montar o al joystick.
    if ((!this.build.open || this.actions.blocking) && this.actions.down(p.x, p.y, p.id)) return;
    if ((this.app.client.latest().playerFlags & PLAYER_FLAG.grabbed) !== 0) {
      this.actions.struggle();
      return;
    }
    if (this.whistle.down(p.x, p.y)) return;
    if (this.build.down(p.x, p.y, p.id)) return;
    if (this.chip.down(p.x, p.y)) return;
    if (p.x >= BASE_WIDTH / 2 && this.swipePointer === null) {
      this.swipePointer = p.id;
      this.swipeStart.x = p.x;
      this.swipeStart.y = p.y;
      this.swipeStart.at = performance.now();
      return;
    }
    if (this.stickPointer === null && p.x < BASE_WIDTH / 2) {
      this.stickPointer = p.id;
      this.stickOrigin = { x: p.x, y: p.y };
      this.base.setPosition(p.x, p.y).setVisible(true);
      this.knob.setPosition(p.x, p.y).setVisible(true);
    }
  };

  private readonly onMove = (p: Phaser.Input.Pointer): void => {
    this.actions.move(p.x, p.y, p.id);
    this.build.move(p.x, p.y, p.id);
    if (p.id !== this.stickPointer) return;
    stickVector(this.stickOrigin.x, this.stickOrigin.y, p.x, p.y, this.intent);
    this.knob.setPosition(
      this.stickOrigin.x + this.intent.x * STICK_RADIUS,
      this.stickOrigin.y + this.intent.y * STICK_RADIUS,
    );
  };

  private readonly onUp = (p: Phaser.Input.Pointer): void => {
    this.down.delete(p.id);
    this.actions.up(p.id);
    this.build.up(p.id);
    this.whistle.up();
    if (p.id === this.stickPointer) this.releaseStick();
    if (p.id === this.swipePointer) {
      this.swipePointer = null;
      const s = this.swipeStart;
      if (swipeDir(s.x, s.y, p.x, p.y, performance.now() - s.at, this.dodgeDir)) {
        this.dodge(this.dodgeDir.x, this.dodgeDir.y);
      }
    }
  };

  private dodge(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    this.app.client.send({ type: 'dodge', dx, dy });
  }

  /** Suelta el joystick: al soltar el dedo o al abrirse un menú (con un menú abierto no se camina). */
  private releaseStick(): void {
    this.stickPointer = null;
    this.intent.x = 0;
    this.intent.y = 0;
    this.base.setVisible(false);
    this.knob.setVisible(false);
  }

  private readonly toggleDebug = (): void => {
    if (!this.app.devTools) return;
    this.debug.setVisible(!this.debug.visible);
    this.measure.setVisible(this.debug.visible);
    this.measureLabel = NaN;
    if (!this.debug.visible) this.app.fieldsOverlay.mode = FIELD_MODE.off;
  };

  /** F4 o tocar el texto del debug: apagado → olor → esporas → luz. Solo con el debug abierto. */
  private readonly cycleField = (): void => {
    if (!this.debug.visible) return;
    const fo = this.app.fieldsOverlay;
    fo.mode = nextFieldMode(fo.mode);
    this.lastDebug = -Infinity;
  };

  /** Alimenta la grabación con cada mensaje `stats` del worker y comparte el informe al terminar. */
  private updatePerf(now: number): void {
    const perf = this.app.perf;
    const recording = perf.recording(now);
    const w = this.app.client.workerStats();
    if (w !== null && w !== this.lastStats) {
      this.lastStats = w;
      perf.tick(w.tickMsAvg, w.tickMsMax);
    }
    if (this.wasRecording && !recording) this.finishReport();
    this.wasRecording = recording;
    // Solo se reescribe cuando cambia (cada segundo grabando): no ensuciar la medición con texto por frame.
    const label = recording ? perf.remaining(now) : this.lastReport === '' ? -1 : -2;
    if (this.measure.visible && label !== this.measureLabel) {
      this.measureLabel = label;
      this.measure.setText(
        recording
          ? `midiendo… ${perf.remaining(now)} s (no toques nada)`
          : `[ medir ${(perf.durationMs / 1000).toFixed(0)} s y compartir ]${this.lastReport === '' ? '' : `\n${this.lastReport}`}`,
      );
    }
  }

  private finishReport(): void {
    const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
    const dpr = window.devicePixelRatio;
    this.lastReport = this.app.perf.report({
      date: new Date().toISOString().slice(0, 10),
      commit: this.app.commit,
      device: deviceName(navigator.userAgent),
      screen: `${Math.round(screen.width * dpr)}×${Math.round(screen.height * dpr)}`,
      memoryMb: memory === undefined ? null : memory.usedJSHeapSize / 1e6,
    });
    void shareText('Barbecho · rendimiento', this.lastReport);
  }

  override update(time: number): void {
    const k = this.keys;
    if (this.actions.blocking) this.releaseStick();
    else if (this.stickPointer === null && k !== null) {
      keysVector(
        k.a.isDown || k.left.isDown,
        k.d.isDown || k.right.isDown,
        k.w.isDown || k.up.isDown,
        k.s.isDown || k.down.isDown,
        this.intent,
      );
    }
    this.actions.update(this.intent);
    if (intentChanged(this.sent, this.intent)) {
      this.app.client.send(moveIntent(this.intent.x, this.intent.y));
      this.sent.x = this.intent.x;
      this.sent.y = this.intent.y;
    }
    this.hud.update(this.app.client.latest(), performance.now());
    this.buildButton.set(this.build.open);
    this.build.update(performance.now());
    if (this.app.devTools) this.updatePerf(performance.now());
    if (this.debug.visible && time - this.lastDebug >= DEBUG_REFRESH_MS) {
      this.lastDebug = time;
      this.refreshDebug();
    }
  }

  private refreshDebug(): void {
    const s = this.summary;
    this.app.frameStats.flush(s);
    const w = this.app.client.workerStats();
    const tick = w === null ? '—' : `${w.tickMsAvg.toFixed(2)} (máx ${w.tickMsMax.toFixed(2)})`;
    this.debug.setText(
      [
        `fps ${s.fps.toFixed(0)}  frame ${s.frameMs.toFixed(1)} ms`,
        `render ${s.renderMs.toFixed(2)} ms (máx ${s.renderMsMax.toFixed(2)})`,
        `tick ${tick} ms`,
        `agentes ${w?.agents ?? '—'}  draw calls ${this.app.probe.drawCalls}`,
        `snapshots saltados ${w?.dropped ?? 0}  tick sim ${this.app.client.latest().tick}`,
        nodesLine(summarizeNodes(this.app.client.latest(), this.nodes)),
        fieldLine(this.app.fieldsOverlay.mode, this.app.fieldsOverlay.max),
      ].join('\n'),
    );
  }
}
