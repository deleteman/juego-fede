import { CONTENT } from '@barbecho/content';
import * as Phaser from 'phaser';
import { SCENES, TILE, type App } from '../app';
import { createRenderFrame } from '../bridge/client';
import { createAgentsView, type AgentsView } from '../render/agents-view';
import { createFarmView, type FarmView } from '../render/farm-view';
import { createGroundFx, type GroundFx } from '../render/fx/ground-fx';
import { createWaterFx, type WaterFx } from '../render/fx/water-fx';
import { createShadows, createSpriteShadow, type ShadowCaster } from '../render/shadows';
import { frameOf, SHEET_KEY } from '../render/sheet';
import { createSoilView, type SoilView } from '../render/soil-view';
import { createWeatherView, type WeatherView } from '../render/weather-view';
import { ASSETS } from './preload';

/** Capas que tapan al jugador (copas, tejados). */
const DEPTH = {
  ground: 0,
  crops: 0.5,
  /** Ondas y huellas en el agua: sobre los charcos (crops + 0.04), bajo los cultivos y los muebles. */
  water: 0.545,
  /** Sombras proyectadas (objetos y jugador): sobre el suelo y los cultivos, bajo los objetos. */
  shadows: 0.9,
  objects: 1,
  places: 1.5,
  target: 1.8,
  agents: 1.9,
  player: 2,
  /** Chispas, humo, ceniza, polvo y esporas: sobre el jugador, bajo copas y tejados. */
  fx: 2.5,
  occlusion: 3,
  sky: 10,
} as const;

/** Dibuja el mundo a partir del snapshot interpolado. Sin reglas de juego. */
export class WorldScene extends Phaser.Scene {
  private readonly frame = createRenderFrame();
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private target!: Phaser.GameObjects.Sprite;
  private day = -1;
  private farm!: FarmView;
  private agents!: AgentsView;
  private weather!: WeatherView;
  private fx!: GroundFx;
  private soil!: SoilView;
  private water!: WaterFx;
  private drawnTick = -1;

  constructor(private readonly app: App) {
    super(SCENES.world);
  }

  create(): void {
    this.app.orientation.set('landscape');
    const map = this.make.tilemap({ key: ASSETS.map });
    const pack = CONTENT.render.mapTileset;
    const tileset = map.addTilesetImage(pack, pack);
    if (tileset === null) throw new Error(`tileset ${pack} no encontrado en el mapa`);
    map.createLayer('ground', tileset)?.setDepth(DEPTH.ground);
    map.createLayer('objects', tileset)?.setDepth(DEPTH.objects);
    map.createLayer('occlusion', tileset)?.setDepth(DEPTH.occlusion);
    this.farm = createFarmView(this, CONTENT, DEPTH.crops);
    this.soil = createSoilView(this, CONTENT, DEPTH.crops);
    this.water = createWaterFx(this, DEPTH.water, DEPTH.fx);
    this.agents = createAgentsView(this, DEPTH.agents);
    this.weather = createWeatherView(this, CONTENT, DEPTH.sky);
    this.fx = createGroundFx(this, CONTENT.terrain.width, CONTENT.terrain.height, DEPTH.fx);
    createShadows(this, map, pack, this.placeBuildings(), DEPTH.shadows);
    this.playerShadow = createSpriteShadow(this, frameOf(CONTENT.render.player), DEPTH.shadows);
    this.target = this.add.sprite(0, 0, SHEET_KEY, frameOf(CONTENT.render.ui.target)).setDepth(DEPTH.target);

    this.player = this.add.sprite(TILE / 2, TILE / 2, SHEET_KEY, frameOf(CONTENT.render.player)).setDepth(DEPTH.player);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true);
  }

  /** Almacenes fijos, estaciones y vendedores: sprites estáticos en su tile. Devuelve lo colocado, para su sombra. */
  private placeBuildings(): ShadowCaster[] {
    const placed: ShadowCaster[] = [];
    const places: { id: string; position: readonly [number, number] }[] = [
      ...Object.values(CONTENT.stores).flatMap((s) => (s.role === 'placed' ? [s] : [])),
      ...Object.values(CONTENT.stations),
      ...Object.values(CONTENT.vendors),
    ];
    for (const p of places) {
      const ref = CONTENT.render.places[p.id];
      if (ref === undefined) continue;
      const [x, y] = p.position;
      this.add.sprite(x * TILE + TILE / 2, y * TILE + TILE / 2, SHEET_KEY, frameOf(ref)).setDepth(DEPTH.places);
      placed.push({ frame: frameOf(ref), x, y });
    }
    return placed;
  }

  /** Día de juego en `<body data-day>` para el smoke; solo escribe en el DOM cuando cambia. */
  private markDay(tick: number): void {
    const day = Math.floor(tick / CONTENT.config.ticksPerDay);
    if (day === this.day) return;
    this.day = day;
    document.body.dataset['day'] = String(day);
  }

  override update(_time: number, delta: number): void {
    const now = performance.now();
    if (this.app.client.sample(now, this.frame)) {
      // Marca para el smoke (tests/smoke): ms desde la navegación hasta el primer frame con mundo.
      document.body.dataset['firstFrame'] ??= String(Math.round(now));
      this.markDay(this.frame.tick);
      // Posición en tiles → píxeles; el sprite está centrado en su tile.
      this.player.setPosition(this.frame.playerX * TILE + TILE / 2, this.frame.playerY * TILE + TILE / 2);
      this.playerShadow.setPosition(this.player.x, this.player.y + TILE / 2);
    }
    const latest = this.app.client.latest();
    if (latest.tick !== this.drawnTick) {
      this.drawnTick = latest.tick;
      this.farm.update(latest);
      this.soil.update(latest);
      this.agents.update(latest);
      this.fx.onSnapshot(latest);
      this.water.onSnapshot(latest);
    }
    this.fx.update(delta);
    this.water.update(delta, this.frame.playerX, this.frame.playerY);
    const t = this.app.target;
    this.target.setVisible(t.visible).setPosition(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2);
    this.weather.update(latest, delta);
    this.app.frameStats.push(delta, this.app.probe.renderMs);
    this.app.perf.frame(delta, this.app.probe.renderMs, this.app.probe.drawCalls);
  }
}
