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
};

/** Puerto de alimentación de los componentes eléctricos: solo admite cables desde una batería. */
export const POWER_PORT = 'power';

const base = {
  id: entityId,
  nameKey: textKey.describe('Clave del nombre visible, con su `.definite` («la placa de presión»)'),
};

const draw = z
  .int()
  .positive()
  .describe('Carga de batería que gasta por cada tick en que su salida (o su acción) vale 1; sin carga no funciona');

/** Mecánicos: los mueve la cuerda; disparan una vez y quedan desarmados hasta que alguien los rearma. */
const rope = z
  .strictObject({ ...base, behavior: z.enum(['pressure-plate', 'tripwire', 'pit', 'blade']) })
  .describe('Mecánico (cuerda): un disparo y rearmar');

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

const electric = z
  .strictObject({ ...base, behavior: z.enum(['and', 'or', 'not', 'speaker', 'lime-sprayer']), draw })
  .describe('Eléctrico: lógica (placas Arduino) o actuador que actúa mientras su entrada vale 1');

const battery = z
  .strictObject({
    ...base,
    behavior: z.literal('battery'),
    charge: z.int().positive().describe('Carga con la que se coloca, en las mismas unidades que `draw`'),
  })
  .describe('Batería: alimenta por cable a los eléctricos');

export const componentSchema = z
  .discriminatedUnion('behavior', [rope, photocell, timer, electric, battery])
  .describe('Componente de trampa o automatización (data/components/<id>.json)');

export type Component = z.infer<typeof componentSchema>;

export const trapsSchema = z
  .strictObject({
    capacity: z.int().min(1).max(0x7fff).describe('Componentes colocados como máximo en la región activa'),
    wireCapacity: z.int().min(1).max(0xffff).describe('Cables como máximo en la región activa'),
    wireLength: z.number().positive().describe('Distancia máxima en tiles entre los dos extremos de un cable'),
    tripwireLength: z.int().min(1).max(32).describe('Tiles como máximo que cruza un cable trampa tendido'),
  })
  .describe('Límites del grafo de componentes (data/config/traps.json)');

export type TrapsConfig = z.infer<typeof trapsSchema>;
