import * as Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, SCENES, type App } from '../app';
import { moveIntent } from '../bridge/commands';
import { intentChanged, keysVector, STICK_RADIUS, stickVector, type Vec } from '../input/stick';
import { createFrameSummary } from '../ui/frame-stats';

const BUTTON = { x: BASE_WIDTH - 44, y: BASE_HEIGHT - 44, r: 22 } as const;
const DEBUG_REFRESH_MS = 500;

type Keys = Record<'w' | 'a' | 's' | 'd' | 'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

/** Controles táctiles propios y overlay de debug. Solo despacha comandos; no decide nada del juego. */
export class UiScene extends Phaser.Scene {
  private readonly intent: Vec = { x: 0, y: 0 };
  private readonly sent: Vec = { x: 0, y: 0 };
  private readonly summary = createFrameSummary();
  private stickPointer: number | null = null;
  private stickOrigin: Vec = { x: 0, y: 0 };
  private readonly down = new Set<number>();
  private keys: Keys | null = null;
  private base!: Phaser.GameObjects.Arc;
  private knob!: Phaser.GameObjects.Arc;
  private button!: Phaser.GameObjects.Arc;
  private debug!: Phaser.GameObjects.Text;
  private lastDebug = 0;

  constructor(private readonly app: App) {
    super(SCENES.ui);
  }

  create(): void {
    this.base = this.add.circle(0, 0, STICK_RADIUS, 0xffffff, 0.12).setVisible(false);
    this.knob = this.add.circle(0, 0, 9, 0xffffff, 0.35).setVisible(false);
    this.button = this.add.circle(BUTTON.x, BUTTON.y, BUTTON.r, 0xffffff, 0.15);
    this.debug = this.add
      .text(4, 4, '', { fontFamily: 'monospace', fontSize: '8px', color: '#cfc6b8', backgroundColor: '#00000088' })
      .setVisible(false);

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
    }
  }

  private readonly onDown = (p: Phaser.Input.Pointer): void => {
    this.down.add(p.id);
    if (this.down.size >= 3) this.toggleDebug();
    if (Phaser.Math.Distance.Between(p.x, p.y, BUTTON.x, BUTTON.y) <= BUTTON.r) {
      this.button.setFillStyle(0xffffff, 0.35); // aún sin acción contextual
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
    if (p.id !== this.stickPointer) return;
    stickVector(this.stickOrigin.x, this.stickOrigin.y, p.x, p.y, this.intent);
    this.knob.setPosition(
      this.stickOrigin.x + this.intent.x * STICK_RADIUS,
      this.stickOrigin.y + this.intent.y * STICK_RADIUS,
    );
  };

  private readonly onUp = (p: Phaser.Input.Pointer): void => {
    this.down.delete(p.id);
    this.button.setFillStyle(0xffffff, 0.15);
    if (p.id !== this.stickPointer) return;
    this.stickPointer = null;
    this.intent.x = 0;
    this.intent.y = 0;
    this.base.setVisible(false);
    this.knob.setVisible(false);
  };

  private readonly toggleDebug = (): void => {
    if (this.app.devTools) this.debug.setVisible(!this.debug.visible);
  };

  override update(time: number): void {
    const k = this.keys;
    if (this.stickPointer === null && k !== null) {
      keysVector(
        k.a.isDown || k.left.isDown,
        k.d.isDown || k.right.isDown,
        k.w.isDown || k.up.isDown,
        k.s.isDown || k.down.isDown,
        this.intent,
      );
    }
    if (intentChanged(this.sent, this.intent)) {
      this.app.client.send(moveIntent(this.intent.x, this.intent.y));
      this.sent.x = this.intent.x;
      this.sent.y = this.intent.y;
    }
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
      ].join('\n'),
    );
  }
}
