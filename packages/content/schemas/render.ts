import { z } from 'zod';
import { entityId } from './common.ts';

/** `<pack>:<índice>` (índice 0-based en la hoja empaquetada del pack) o `custom:<id>` (game/src/render/pixel-art.ts). */
export const frameRef = z
  .string()
  .regex(/^[a-z0-9-]+:[a-z0-9-]+$/, 'pack:índice o custom:<id>')
  .describe('Sprite: pack:índice o custom:<id>');

const pack = z.strictObject({
  path: z.string().describe('Hoja empaquetada (sin separación) bajo game/public/assets/'),
  cols: z.int().positive().describe('Tiles por fila'),
  rows: z.int().positive().describe('Filas'),
});

const sitePiece = z.strictObject({
  ref: frameRef,
  dx: z.number().multipleOf(0.5).describe('Columna desde el origen del solar, en tiles (medio tile para puertas 2×2)'),
  dy: z.number().multipleOf(0.5).describe('Fila desde el origen del solar; negativa = sobresale por arriba (tejado)'),
  flipX: z.boolean().default(false).describe('Espejo horizontal (faldón izquierdo del tejado)'),
  w: z.int().min(1).max(16).default(1).describe('Repite la pieza en tantas columnas hacia la derecha'),
  h: z.int().min(1).max(16).default(1).describe('Repite la pieza en tantas filas hacia abajo'),
  castFrom: z
    .number()
    .multipleOf(0.5)
    .optional()
    .describe(
      'Fila (como dy) desde la que se alza, para la sombra y el orden por Y con el jugador; por defecto, wall e ' +
        'inner desde su propia fila y shell y roof desde la fila de delante de los muros. Un objeto de varias ' +
        'filas (roca, cama) lleva la de abajo en todas sus piezas',
    ),
  flat: z
    .boolean()
    .default(false)
    .describe(
      'A ras de suelo aunque su capa sea otra (el suelo del interior donde estaban los muros): se dibuja con el ' +
        'suelo y no entra en el orden por Y; conserva el fundido de su capa',
    ),
  layer: z
    .enum(['floor', 'wall', 'inner', 'shell', 'roof'])
    .describe(
      'floor: suelo, sin sombra; wall: muro a la altura del jugador, con sombra; inner: muebles y muros del ' +
        'interior, solo con el jugador dentro, sin sombra; shell: fachada y hastial vistos desde fuera, con ' +
        'sombra, se desvanecen con el jugador dentro; roof: tejado que tapa al que pasa detrás, igual que shell',
    ),
});

export const renderSchema = z
  .strictObject({
    packs: z
      .record(entityId, pack)
      .describe('Hojas de 16 px (Kenney CC0 y Craftpix free, docs/tilesets); se combinan en una al arrancar'),
    mapTileset: entityId.describe('Pack que usa el mapa de Tiled (data/maps)'),
    player: frameRef.describe('Sprite del jugador'),
    zombie: z
      .strictObject({
        stand: frameRef.describe('Zombie de pie, en blanco y grises: el render lo tiñe con el color de su estado'),
        down: frameRef.describe('Zombie derribado, tumbado de lado; también se tiñe'),
        gritonHead: frameRef.describe('Cabeza pálida del gritón, sin teñir, encima del zombie de pie'),
        gritonHeadDown: frameRef.describe('Cabeza pálida del gritón derribado'),
      })
      .describe('Sprites de los zombies; cada uno proyecta su propia silueta como sombra'),
    tilled: z
      .strictObject({
        single: frameRef.describe('Hilera de un solo tile, cerrada por los dos lados'),
        left: frameRef.describe('Extremo izquierdo de una hilera'),
        middle: frameRef.describe('Tramo del medio de una hilera; se repite'),
        right: frameRef.describe('Extremo derecho de una hilera'),
      })
      .describe(
        'Tierra labrada en hileras horizontales: la pieza depende de si los vecinos de izquierda y derecha están labrados',
      ),
    withered: frameRef.describe('Restos de un cultivo marchito, sobre la tierra apelmazada hasta volver a labrar'),
    ash: frameRef.describe('Suelo quemado: ceniza tras el fuego (y, teñido, la casilla mientras arde)'),
    limed: frameRef.describe('Suelo encalado mientras dura la cal'),
    flames: z.tuple([frameRef, frameRef, frameRef]).describe('Llamas sobre una casilla ardiendo; se alternan en bucle'),
    corpses: z
      .tuple([frameRef, frameRef, frameRef])
      .describe('Pila de cadáveres de una casilla: uno, unos pocos y el montón que ya choca (corpses.blockAt)'),
    crops: z
      .record(
        z.string(),
        z.strictObject({
          growing: z.tuple([frameRef, frameRef, frameRef]).describe('Fases por tercios de crecimiento'),
          ready: frameRef.describe('Listo para cosechar'),
        }),
      )
      .describe('Por cultivo (data/crops)'),
    pile: frameRef.describe('Pila en el suelo'),
    coin: frameRef.describe('Icono de monedas del HUD'),
    items: z.record(z.string(), frameRef).describe('Icono por objeto (data/items)'),
    places: z.record(z.string(), frameRef).describe('Sprite por almacén fijo, estación o vendedor (por id)'),
    components: z
      .record(z.string(), frameRef)
      .describe('Sprite de cada pieza de trampa (data/components), en el suelo y en la paleta de montar'),
    weaponIcons: z
      .record(z.string(), frameRef)
      .describe('Icono de cada arma (data/weapons) en el selector y dentro del botón al golpear'),
    weaponArcs: z
      .record(
        z.string(),
        z
          .string()
          .regex(/^[a-z]+_\d{2}(_rotated)?$/, 'nombre de textura de game/public/assets/kenney-particles')
          .describe('Textura del Kenney Particle Pack (docs/particulas.md)'),
      )
      .describe('Arco que dibuja cada arma cuerpo a cuerpo al golpear (data/weapons); las de distancia no llevan'),
    sites: z
      .record(
        z.string(),
        z
          .array(z.array(sitePiece))
          .describe('Piezas por etapa: [0] ruina, [k] tras terminar k etapas; la última es el solar en pie'),
      )
      .describe('Cómo se monta cada solar (data/sites) por etapas; cambiar de tileset es cambiar estas piezas'),
    ui: z
      .strictObject({
        panel: frameRef.describe('Fondo de los menús (9-slice de un tile, márgenes de 5 px)'),
        row: frameRef.describe('Fila pulsable de un menú (9-slice, 3 px a los lados y 5 arriba y abajo)'),
        close: frameRef.describe('Botón de cerrar un menú'),
        target: frameRef.describe('Marco sobre el tile al que apunta el botón contextual'),
        slot: frameRef.describe('Cuadro del selector de arma, bajo su icono'),
        whistle: frameRef.describe('Icono del botón de silbar'),
        build: frameRef.describe('Icono del botón de montar trampas'),
      })
      .describe('Piezas de la interfaz'),
  })
  .describe('Sprites del juego (data/config/render.json); cambiar aquí no toca código');

export type RenderConfig = z.infer<typeof renderSchema>;
