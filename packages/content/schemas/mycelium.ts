import { z } from 'zod';
import { entityId } from './common.ts';

const weight = z.number().min(0);
const perSeason = <T extends z.ZodType>(t: T) => z.strictObject({ spring: t, summer: t, autumn: t, winter: t });

export const myceliumSchema = z
  .strictObject({
    saturation: z
      .number()
      .positive()
      .max(100)
      .describe('Esporulación (0–100) a la que una casilla brota en nodo y se queda saturada'),
    approachPerHour: z
      .number()
      .positive()
      .max(1)
      .describe('Fracción del camino hacia su objetivo que recorre la esporulación de una casilla cada hora'),
    seasonRate: perSeason(z.number().min(0)).describe(
      'Multiplica approachPerHour según la estación (0 = el hongo duerme: ni sube ni baja)',
    ),
    initial: z
      .strictObject({
        shade: weight.describe('Esporulación inicial por unidad de sombra del tile'),
        moisture: weight.describe('Esporulación inicial por unidad de humedad base del suelo'),
      })
      .describe('Esporulación con la que empieza el mapa, desde las propiedades del terreno'),
    target: z
      .strictObject({
        moisture: weight.describe('Objetivo que suma la humedad del suelo, por unidad de humedad'),
        shade: weight.describe('Objetivo que suma la sombra húmeda, por unidad de sombra × humedad del suelo'),
        organic: weight.describe(
          'Objetivo que suma la materia orgánica (restos marchitos = 1; cultivo pasándose = lo que lleva pasado)',
        ),
        airborne: weight.describe('Objetivo que suman las esporas en el aire de su celda, por unidad'),
        network: weight.describe(
          'Objetivo que suma la red: esporulación media de los 4 vecinos (/100), multiplicada por la humedad',
        ),
        puddle: weight.describe('Objetivo que suma el agua encharcada sobre la casilla, por unidad de profundidad'),
        sun: weight.describe('Objetivo que resta el sol directo, por unidad de (1 − sombra)'),
        drainage: weight.describe('Objetivo que resta el drenaje del suelo, por unidad de drenaje'),
      })
      .describe('Objetivo de esporulación de una casilla: suma de pesos por propiedad, recortado a [0, 100 + margen]'),
    targetMax: z
      .number()
      .min(100)
      .describe('Techo del objetivo; por encima de 100 deja que las casillas peores lleguen a saturar'),
    node: z
      .strictObject({
        sporesPerHour: z.number().positive().describe('Esporas que un nodo suelta al aire de su celda cada hora'),
        max: z.int().positive().max(4096).describe('Nodos a la vez en la región; al llenarse no brotan más'),
        drainRadius: z
          .int()
          .min(0)
          .max(8)
          .describe('Tiles alrededor (cuadrado) de los que tira el nodo al brotar: espacia los nodos'),
        drainFraction: z
          .number()
          .min(0)
          .max(1)
          .describe('Fracción de su esporulación que pierden esos tiles cuando brota el nodo'),
        minHoursBetween: z
          .number()
          .min(0)
          .describe('Horas mínimas entre dos nodos de la región: las casillas saturadas esperan y brota una al azar'),
      })
      .describe('Nodos: cuerpos fructíferos que brotan al saturar'),
    lime: z
      .strictObject({
        item: entityId.describe('Objeto que se gasta al encalar (id de data/items)'),
        radius: z.int().min(0).max(4).describe('Tiles alrededor (cuadrado) que cubre un puñado de cal'),
        hours: z
          .int()
          .min(1)
          .max(0xffff)
          .describe('Horas que la cal mantiene la casilla sin hongo: su esporulación no sube'),
      })
      .describe('Cal: quema las esporas y los nodos donde cae y deja la tierra estéril un tiempo'),
  })
  .describe('Micelio: esporulación por casilla y nodos (data/config/mycelium.json)');

export type MyceliumConfig = z.infer<typeof myceliumSchema>;
