import { CONTENT } from '@barbecho/content';
import * as Phaser from 'phaser';
import { SCENES, TILE, type App } from '../app';
import { createRenderFrame } from '../bridge/client';
import { createAgentsView, type AgentsView } from '../render/agents-view';
import { createFarmView, type FarmView } from '../render/farm-view';
import { createFieldsOverlay, type FieldsOverlay } from '../render/fields-overlay';
import { createHouseView, type HouseView } from '../render/house-view';
import { createCombatFx, type CombatFx } from '../render/fx/combat-fx';
import { createGroundFx, type GroundFx } from '../render/fx/ground-fx';
import { createPlayerFx, type PlayerFx } from '../render/fx/player-fx';
import { createProjectileFx, type ProjectileFx } from '../render/fx/projectile-fx';
import { createWaterFx, type WaterFx } from '../render/fx/water-fx';
import { createTreeView, type TreeView } from '../render/tree-view';
import { createShadows, createSpriteShadow, type ShadowCaster } from '../render/shadows';
import { frameOf, SHEET_KEY } from '../render/sheet';
import { createSoilView, type SoilView } from '../render/soil-view';
import { createWeatherView, type WeatherView } from '../render/weather-view';
import { ASSETS } from './preload';

/** Capas que tapan al jugador (copas, tejados). */
/** Puntos de la línea de puntería: uno cada AIM_DOT px. */
const AIM_DOT = 4;

const DEPTH = {
  ground: 0,
  /** Suelo de los solares (cimientos): sobre el mapa, bajo los cultivos y las sombras. */
  siteFloor: 0.4,
  crops: 0.5,
  /** Ondas y huellas en el agua: sobre los charcos (crops + 0.04), bajo los cultivos y los muebles. */
  water: 0.545,
  /** Marcas chamuscadas en el suelo: sobre el agua, bajo las sombras. */
  scorch: 0.55,
  /** Sombras proyectadas (objetos y jugador): sobre el suelo y los cultivos, bajo los objetos. */
  shadows: 0.9,
  objects: 1,
  /** Muebles y muros del interior de un solar: sobre sus muros. */
  inner: 1.05,
  /** Fachada de un solar: tapa los muros del interior vistos desde fuera; el jugador va delante. */
  shell: 1.1,
  places: 1.5,
  target: 1.8,
  agents: 1.9,
  player: 2,
  /** Chispas, humo, ceniza, polvo y esporas: sobre el jugador, bajo copas y tejados. */
  fx: 2.5,
  occlusion: 3,
  sky: 10,
  /** Overlay de campos del debug: sobre la noche, para leerlo también de noche. */
  debug: 11,
} as const;

/** Dibuja el mundo a partir del snapshot interpolado. Sin reglas de juego. */
export class WorldScene extends Phaser.Scene {
  private readonly frame = createRenderFrame();
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  /** Lo que sigue la cámara: el jugador sin temblor ni cojera, para que no tiemble la pantalla. */
  private camAnchor!: Phaser.GameObjects.Zone;
  private target!: Phaser.GameObjects.Sprite;
  private aimLine!: Phaser.GameObjects.Graphics;
  private day = -1;
  private farm!: FarmView;
  private agents!: AgentsView;
  private weather!: WeatherView;
  private fx!: GroundFx;
  private soil!: SoilView;
  private water!: WaterFx;
  private combat!: CombatFx;
  private playerFx!: PlayerFx;
  private projectiles!: ProjectileFx;
  private trees!: TreeView;
  private house!: HouseView;
  private fields!: FieldsOverlay;
  /** Posición del jugador sin efectos (px); playerFx le suma temblor, empujón y cojera. */
  private playerX = TILE / 2;
  private playerY = TILE / 2;
  private drawnTick = -1;
  private repaintShadows: () => void = () => undefined;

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
    const objects = map.createLayer('objects', tileset)?.setDepth(DEPTH.objects);
    const occlusion = map.createLayer('occlusion', tileset)?.setDepth(DEPTH.occlusion) ?? null;
    if (objects == null) throw new Error('el mapa no tiene la capa objects');
    this.farm = createFarmView(this, CONTENT, DEPTH.crops);
    this.soil = createSoilView(this, CONTENT, DEPTH.crops);
    this.water = createWaterFx(this, DEPTH.water, DEPTH.fx);
    this.agents = createAgentsView(this, DEPTH.agents, DEPTH.shadows);
    this.weather = createWeatherView(this, CONTENT, DEPTH.sky);
    const cell = CONTENT.fields.cellTiles;
    const { width, height } = CONTENT.terrain;
    this.fields = createFieldsOverlay(this, Math.ceil(width / cell), Math.ceil(height / cell), cell, DEPTH.debug);
    this.fx = createGroundFx(this, CONTENT.terrain.width, CONTENT.terrain.height, DEPTH.fx);
    this.combat = createCombatFx(this, DEPTH.fx, DEPTH.scorch);
    this.projectiles = createProjectileFx(this, DEPTH.fx, DEPTH.shadows);
    this.playerFx = createPlayerFx(this, DEPTH.fx);
    this.house = createHouseView(this, {
      floor: DEPTH.siteFloor,
      wall: DEPTH.objects,
      inner: DEPTH.inner,
      shell: DEPTH.shell,
      roof: DEPTH.occlusion,
    });
    const repaintShadows = createShadows(this, map, pack, [this.placeBuildings(), this.house.casters], DEPTH.shadows);
    this.repaintShadows = repaintShadows;
    this.trees = createTreeView(this, map, { objects, occlusion }, repaintShadows);
    this.playerShadow = createSpriteShadow(this, frameOf(CONTENT.render.player), DEPTH.shadows);
    this.target = this.add.sprite(0, 0, SHEET_KEY, frameOf(CONTENT.render.ui.target)).setDepth(DEPTH.target);
    this.aimLine = this.add.graphics().setDepth(DEPTH.target);

    this.player = this.add.sprite(TILE / 2, TILE / 2, SHEET_KEY, frameOf(CONTENT.render.player)).setDepth(DEPTH.player);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    this.camAnchor = this.add.zone(TILE / 2, TILE / 2, 1, 1);
    cam.startFollow(this.camAnchor, true);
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

  /** Marco del tile del botón, o, mientras se apunta, el punto de impacto y una línea de puntos hasta él. */
  private drawTarget(): void {
    const aim = this.app.aim;
    const t = aim.active ? aim : this.app.target;
    this.target
      .setVisible(aim.active || this.app.target.visible)
      .setPosition(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2);
    this.aimLine.clear();
    if (!aim.active) return;
    const x0 = this.playerX;
    const y0 = this.playerY;
    const dx = this.target.x - x0;
    const dy = this.target.y - y0;
    const dots = Math.floor(Math.hypot(dx, dy) / AIM_DOT);
    this.aimLine.fillStyle(0xefe6d8, 0.7);
    for (let k = 1; k < dots; k++)
      this.aimLine.fillRect(Math.round(x0 + (dx * k) / dots), Math.round(y0 + (dy * k) / dots), 1, 1);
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
      this.playerX = this.frame.playerX * TILE + TILE / 2;
      this.playerY = this.frame.playerY * TILE + TILE / 2;
      this.playerShadow.setPosition(this.playerX, this.playerY + TILE / 2);
      this.camAnchor.setPosition(this.playerX, this.playerY);
    }
    const latest = this.app.client.latest();
    if (latest.tick !== this.drawnTick) {
      this.drawnTick = latest.tick;
      this.farm.update(latest);
      this.soil.update(latest);
      this.fx.onSnapshot(latest);
      this.water.onSnapshot(latest);
      this.playerFx.onSnapshot(latest);
      this.trees.onSnapshot(latest);
      this.house.onSnapshot(latest, this.repaintShadows);
      const fo = this.app.fieldsOverlay;
      fo.max = this.fields.update(latest.fields, fo.mode);
    }
    this.combat.drain(
      this.app.combat,
      this.playerX,
      this.playerY,
      this.playerFx,
      this.projectiles,
      this.trees,
      this.house,
    );
    this.playerFx.apply(this.player, this.playerX, this.playerY, delta);
    this.agents.update(this.app.client.previous(), latest, this.frame.alpha, this.frame.tick);
    this.combat.update(delta, this.frame.tick);
    this.projectiles.draw(latest.projectiles, this.frame.tick);
    this.fx.update(delta);
    this.trees.update(delta);
    this.house.update(delta);
    this.water.update(delta, this.frame.playerX, this.frame.playerY);
    this.drawTarget();
    this.weather.update(latest, delta);
    this.app.frameStats.push(delta, this.app.probe.renderMs);
    this.app.perf.frame(delta, this.app.probe.renderMs, this.app.probe.drawCalls);
  }
}
