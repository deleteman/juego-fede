// Componentes de trampa y automatización (ADR 0005): cada uno hace una cosa y expone una señal.
import { z } from 'zod';
import { entityId, textKey } from './common.ts';

/** Lo que hace el componente; el evaluador de la sim tiene un caso por comportamiento. */
export const COMPONENT_BEHAVIORS = [
  'pressure-plate',
  'tripwire',
  'photocell',
  'timer',
  'and',
  'or',
  'not',
  'pit',
  'blade',
  'speaker',
  'lime-sprayer',
  'battery',
  'spotlight',
] as const;
export type ComponentBehavior = (typeof COMPONENT_BEHAVIORS)[number];

/** Puertos de señal de entrada de cada comportamiento (los eléctricos tienen además `power`). */
export const COMPONENT_INPUTS: Readonly<Record<ComponentBehavior, readonly string[]>> = {
  'pressure-plate': [],
  tripwire: [],
  photocell: [],
  timer: ['in'],
  and: ['a', 'b'],
  or: ['a', 'b'],
  not: ['in'],
  pit: ['in'],
  blade: ['in'],
  speaker: ['in'],
  'lime-sprayer': ['in'],
  battery: [],
  spotlight: ['in'],
};

/** Puerto de alimentación de los componentes eléctricos: solo admite cables desde una batería. */
export const POWER_PORT = 'power';

const amount = z.strictObject({
  item: entityId.describe('Objeto de data/items'),
  qty: z.int().positive().describe('Unidades'),
});

const base = {
  id: entityId,
  nameKey: textKey.describe('Clave del nombre visible, con su `.definite` («la placa de presión»)'),
  cost: z
    .array(amount)
    .min(1)
    .describe('Lo que gasta de la mochila al colocarlo y devuelve al retirarlo; el cable trampa lo paga por casilla'),
};

const draw = z
  .int()
  .positive()
  .describe('Carga de batería que gasta por cada tick en que su salida (o su acción) vale 1; sin carga no funciona');

/** Mecánicos: los mueve la cuerda; disparan una vez y quedan desarmados hasta que alguien los rearma. */
const rope = z
  .strictObject({ ...base, behavior: z.enum(['pressure-plate', 'tripwire']) })
  .describe('Sensor mecánico (cuerda): un disparo y rearmar');

const noise = z.number().min(0).describe('Volumen en el campo de sonido de cada zombie que alcanza (0 = silencioso)');

const pit = z
  .strictObject({
    ...base,
    behavior: z.literal('pit'),
    noise,
    capacity: z
      .int()
      .min(1)
      .max(255)
      .describe('Cadáveres que caben en el foso; lleno, se camina por encima y deja de tumbar'),
  })
  .describe('Foso (cuerda): se abre en el flanco y queda abierto; el zombie que lo pisa abierto cae y muere');

const blade = z
  .strictObject({
    ...base,
    behavior: z.literal('blade'),
    noise,
    reachTiles: z.number().positive().describe('Distancia desde el centro de su casilla a la que corta'),
    pushTiles: z.number().min(0).describe('Tiles que aparta del centro de su casilla a cada zombie que corta'),
  })
  .describe('Cuchilla (cuerda): un tajo en el flanco; derriba a quien esté al alcance y remata al derribado');

const photocell = z
  .strictObject({
    ...base,
    behavior: z.literal('photocell'),
    draw,
    darkBelow: z
      .number()
      .positive()
      .describe('De noche, vale 1 mientras la luz de su casilla (campo de luz) esté por debajo de esto'),
  })
  .describe('Fotocélula: nivel 1 mientras está oscuro');

const timer = z
  .strictObject({
    ...base,
    behavior: z.literal('timer'),
    draw,
    delay: z.int().min(1).max(0xffff).describe('Con la entrada cableada: ticks que retrasa cada flanco de subida'),
    period: z.int().min(1).max(0xffff).describe('Sin entrada: ticks entre dos pulsos'),
  })
  .describe('Temporizador: retrasa un pulso o late solo');

const logic = z
  .strictObject({ ...base, behavior: z.enum(['and', 'or', 'not']), draw })
  .describe('Placa Arduino: lógica eléctrica');

const speaker = z
  .strictObject({
    ...base,
    behavior: z.literal('speaker'),
    draw,
    loudness: z.number().positive().describe('Volumen de cada pulso en el campo de sonido'),
    everyTicks: z.int().min(1).max(0xffff).describe('Ticks entre dos pulsos mientras su entrada vale 1'),
  })
  .describe('Altavoz: suena en el campo de sonido mientras su entrada vale 1');

const limeSprayer = z
  .strictObject({
    ...base,
    behavior: z.literal('lime-sprayer'),
    draw,
    radius: z.int().min(0).max(8).describe('Casillas alrededor de la suya que encala (0 = solo la suya)'),
  })
  .describe('Aspersor de cal: mientras su entrada vale 1, encala su radio (mata nodos, la esporulación no sube)');

const battery = z
  .strictObject({
    ...base,
    behavior: z.literal('battery'),
    charge: z.int().positive().describe('Carga con la que se coloca, en las mismas unidades que `draw`'),
  })
  .describe('Batería: alimenta por cable a los eléctricos');

const spotlight = z
  .strictObject({
    ...base,
    behavior: z.literal('spotlight'),
    draw,
    level: z.number().positive().max(1).describe('Luz que da en su casilla mientras su entrada vale 1 (campo de luz)'),
    radius: z.number().positive().describe('Tiles que alumbra alrededor'),
    sightTiles: z
      .number()
      .positive()
      .describe('De noche, el zombie que lo tiene a la vista a esta distancia o menos acude a él'),
  })
  .describe('Foco: alumbra mientras su entrada vale 1; de noche atrae a los zombies que lo ven');

export const componentSchema = z
  .discriminatedUnion('behavior', [rope, pit, blade, photocell, timer, logic, speaker, limeSprayer, battery, spotlight])
  .describe('Componente de trampa o automatización (data/components/<id>.json)');

export type Component = z.infer<typeof componentSchema>;

export const trapsSchema = z
  .strictObject({
    capacity: z.int().min(1).max(0x7fff).describe('Componentes colocados como máximo en la región activa'),
    wireCapacity: z.int().min(1).max(0xffff).describe('Cables como máximo en la región activa'),
    wireLength: z.number().positive().describe('Distancia máxima en tiles entre los dos extremos de un cable'),
    tripwireLength: z.int().min(1).max(32).describe('Tiles como máximo que cruza un cable trampa tendido'),
    testTicks: z
      .int()
      .min(1)
      .max(0xffff)
      .describe('Prueba de día: ticks que una fotocélula se da por tapada al probarla a mano'),
  })
  .describe('Límites del grafo de componentes (data/config/traps.json)');

export type TrapsConfig = z.infer<typeof trapsSchema>;
