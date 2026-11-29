import { CONTENT } from '@barbecho/content';
import * as Phaser from 'phaser';
import { SCENES, TILE, type App } from '../app';
import { createRenderFrame } from '../bridge/client';
import { createAgentsView, type AgentsView } from '../render/agents-view';
import { createAimMarker, type AimMarker } from '../render/aim-marker';
import { createSoundWaves, type SoundWaves } from '../render/sound-waves';
import { createStationFx, type StationFx } from '../render/fx/station-fx';
import { createTrapFx, type TrapFx } from '../render/fx/trap-fx';
import { createBuildOverlay, type BuildOverlay } from '../render/build-overlay';
import { createTrapView, type TrapView } from '../render/trap-view';
import { createBrushView, type BrushView } from '../render/brush-view';
import { createFarmView, type FarmView } from '../render/farm-view';
import { createCorpseView, type CorpseView } from '../render/corpse-view';
import { createFieldsOverlay, type FieldsOverlay } from '../render/fields-overlay';
import { createHouseView, type HouseView } from '../render/house-view';
import { createCombatFx, type CombatFx } from '../render/fx/combat-fx';
import { createGroundFx, type GroundFx } from '../render/fx/ground-fx';
import { createHearthFx, type HearthFx } from '../render/fx/hearth-fx';
import { createPlayerFx, type PlayerFx } from '../render/fx/player-fx';
import { createProjectileFx, type ProjectileFx } from '../render/fx/projectile-fx';
import { createWaterFx, type WaterFx } from '../render/fx/water-fx';
import { createTreeView, type TreeView } from '../render/tree-view';
import { DEPTH, MOVER_BIAS, ySort, ySortFrame } from '../render/depth';
import { createShadows, createSpriteShadow, type ShadowCaster } from '../render/shadows';
import { frameOf, SHEET_KEY } from '../render/sheet';
import { createSoilView, type SoilView } from '../render/soil-view';
import { createWeatherView, type WeatherView } from '../render/weather-view';
import { ASSETS } from './preload';

/** Dibuja el mundo a partir del snapshot interpolado. Sin reglas de juego. */
export class WorldScene extends Phaser.Scene {
  private readonly frame = createRenderFrame();
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  /** Lo que sigue la cámara: el jugador sin temblor ni cojera, para que no tiemble la pantalla. */
  private camAnchor!: Phaser.GameObjects.Zone;
  private aimMarker!: AimMarker;
  private soundWaves!: SoundWaves;
  private stationFx!: StationFx;
  private trapView!: TrapView;
  private trapFx!: TrapFx;
  private buildOverlay!: BuildOverlay;
  private day = -1;
  private farm!: FarmView;
  private corpses!: CorpseView;
  private agents!: AgentsView;
  private weather!: WeatherView;
  private fx!: GroundFx;
  private hearth!: HearthFx;
  private soil!: SoilView;
  private water!: WaterFx;
  private combat!: CombatFx;
  private playerFx!: PlayerFx;
  private projectiles!: ProjectileFx;
  private trees!: TreeView;
  private brush!: BrushView;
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
    // Los troncos se dibujan como sprites ordenados por Y (tree-view.ts); la capa queda como datos de sombras y tala.
    const objects = map.createLayer('objects', tileset)?.setVisible(false).setActive(false);
    const occlusion = map.createLayer('occlusion', tileset)?.setDepth(DEPTH.occlusion) ?? null;
    if (objects == null) throw new Error('el mapa no tiene la capa objects');
    this.farm = createFarmView(this, CONTENT, DEPTH.crops);
    this.corpses = createCorpseView(this, CONTENT, DEPTH.shadows);
    this.soil = createSoilView(this, CONTENT, DEPTH.crops);
    this.water = createWaterFx(this, DEPTH.water, DEPTH.fx);
    this.agents = createAgentsView(this, DEPTH.fx, DEPTH.shadows);
    this.weather = createWeatherView(this, CONTENT, DEPTH.sky);
    const cell = CONTENT.fields.cellTiles;
    const { width, height } = CONTENT.terrain;
    this.fields = createFieldsOverlay(this, Math.ceil(width / cell), Math.ceil(height / cell), cell, DEPTH.debug);
    this.fx = createGroundFx(this, CONTENT.terrain.width, CONTENT.terrain.height, DEPTH.fx);
    this.combat = createCombatFx(this, DEPTH.fx, DEPTH.scorch);
    this.projectiles = createProjectileFx(this, DEPTH.fx, DEPTH.shadows);
    this.playerFx = createPlayerFx(this, DEPTH.fx);
    this.house = createHouseView(this, { floor: DEPTH.siteFloor, roof: DEPTH.occlusion });
    // El humo sale por encima del tejado; el brillo de la ventana, sobre la fachada.
    this.hearth = createHearthFx(this, { smoke: DEPTH.occlusion + 0.01, glow: DEPTH.fx });
    const repaintShadows = createShadows(this, map, pack, [this.placeBuildings(), this.house.casters], DEPTH.shadows);
    this.repaintShadows = repaintShadows;
    this.trees = createTreeView(this, map, { objects, occlusion }, repaintShadows);
    // Sobre la capa de cultivos (crops + 0.05) y bajo la copa que tiembla con el hachazo (occlusion + 0.01).
    this.brush = createBrushView(this, this.farm, this.trees, {
      crops: DEPTH.crops + 0.051,
      canopy: DEPTH.occlusion + 0.005,
    });
    this.playerShadow = createSpriteShadow(this, frameOf(CONTENT.render.player), DEPTH.shadows);
    this.aimMarker = createAimMarker(this, this.app, DEPTH.target);
    this.soundWaves = createSoundWaves(this, DEPTH.sound);
    this.stationFx = createStationFx(this, DEPTH.fx, DEPTH.sound);
    // Cables y piezas a ras de suelo sobre las marcas chamuscadas; el brillo de la señal, sobre la noche.
    this.trapView = createTrapView(this, CONTENT, {
      ground: DEPTH.scorch + 0.002,
      shadow: DEPTH.shadows,
      lit: DEPTH.sound,
    });
    this.trapFx = createTrapFx(this, DEPTH.fx, DEPTH.sound);
    this.buildOverlay = createBuildOverlay(this, this.app, DEPTH.sound + 0.1);

    this.player = this.add.sprite(TILE / 2, TILE / 2, SHEET_KEY, frameOf(CONTENT.render.player));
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
      this.add
        .sprite(x * TILE + TILE / 2, y * TILE + TILE / 2, SHEET_KEY, frameOf(ref))
        .setDepth(ySortFrame(y * TILE, frameOf(ref)));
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
      // La posición de la sim son los pies (lo que choca, 2.7e2d): el sprite, centrado, va medio tile
      // por encima y su sombra y su orden por Y, en los pies.
      this.playerX = this.frame.playerX * TILE;
      this.playerY = this.frame.playerY * TILE - TILE / 2;
      this.playerShadow.setPosition(this.playerX, this.playerY + TILE / 2);
      this.camAnchor.setPosition(this.playerX, this.playerY);
    }
    const latest = this.app.client.latest();
    // La vista del frame anterior: cull.ts deja margen para el frame de retraso del seguimiento.
    const view = this.cameras.main.worldView;
    if (latest.tick !== this.drawnTick) {
      this.drawnTick = latest.tick;
      this.farm.update(latest);
      this.corpses.update(latest);
      this.soil.update(latest);
      this.fx.onSnapshot(latest);
      this.water.onSnapshot(latest);
      this.playerFx.onSnapshot(latest);
      this.trees.onSnapshot(latest);
      this.house.onSnapshot(latest, this.repaintShadows);
      this.hearth.onSnapshot(latest);
      this.soundWaves.onSnapshot(latest);
      this.stationFx.onSnapshot(latest);
      this.trapView.onSnapshot(latest);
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
    // Por la Y de los pies, sin temblor: con un zombie o un tronco en su misma fila, el jugador va delante.
    const depth = ySort(this.playerY + TILE / 2) + MOVER_BIAS;
    if (this.player.depth !== depth) this.player.setDepth(depth);
    this.agents.update(this.app.client.previous(), latest, this.frame.alpha, this.frame.tick, view);
    this.combat.update(delta, this.frame.tick);
    this.projectiles.draw(latest.projectiles, this.frame.tick);
    this.fx.update(delta);
    this.stationFx.update(delta);
    this.trapFx.drain(this.app.traps);
    this.trapFx.update(delta);
    this.trapView.update(now);
    this.trees.update(delta);
    this.trees.cull(view);
    const prev = this.app.client.previous();
    this.brush.update(
      this.frame.playerX,
      this.frame.playerY,
      latest.playerX - prev.playerX,
      latest.playerY - prev.playerY,
      delta,
    );
    this.house.update(delta);
    this.hearth.update(delta);
    this.water.update(delta, this.frame.playerX, this.frame.playerY);
    this.buildOverlay.draw(this.frame.playerX, this.frame.playerY, latest);
    this.aimMarker.draw(this.playerX, this.playerY + TILE / 2, prev, latest, this.frame.alpha, delta);
    this.weather.update(latest, delta);
    this.soundWaves.draw(this.frame.tick);
    this.app.frameStats.push(delta, this.app.probe.renderMs);
    this.app.perf.frame(delta, this.app.probe);
  }
}
