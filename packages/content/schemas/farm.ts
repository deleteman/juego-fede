import { z } from 'zod';
import { entityId } from './common.ts';

const unit = z.number().min(0).max(1);
const band = z
  .tuple([unit, unit])
  .refine(([lo, hi]) => lo < hi, 'el mínimo debe ser menor que el máximo')
  .describe('Humedad [mínima, máxima] en la que el cultivo crece');
const perSeason = z.strictObject({ spring: unit, summer: unit, autumn: unit, winter: unit });
const factor = z.number().positive().max(10);
const perLevel = <T extends z.ZodType>(t: T) => z.strictObject({ low: t, medium: t, high: t });

/** Verbos de granja; el orden es estable (la sim y la Crónica los guardan por índice). Solo se añade al final. */
export const FARM_VERBS = ['till', 'plant', 'water', 'harvest', 'pickup', 'lime', 'ignite', 'chop', 'build'] as const;
export type FarmVerb = (typeof FARM_VERBS)[number];
/** Herramienta sin arma: lo que se hace a mano. */
export const HANDS = 'hands';

export const farmSchema = z
  .strictObject({
    defaultSoil: entityId.describe('Suelo de los tiles de ground vacíos o sin suelo asignado'),
    shadeRadius: z
      .int()
      .min(0)
      .max(4)
      .describe('Tiles alrededor de la base de un árbol (data/structures, kind tree) que reciben sombra'),
    reach: z.number().positive().max(4).describe('Distancia máxima en tiles del jugador al tile sobre el que actúa'),
    aim: z
      .strictObject({
        coneDegrees: z
          .number()
          .min(0)
          .max(90)
          .describe('Medio ángulo del cono delante del jugador en el que el botón busca a qué engancharse'),
        releaseDegrees: z
          .number()
          .min(0)
          .max(180)
          .describe('Giro (desde la mirada hasta el objetivo) a partir del cual se suelta el enganche'),
        trackTiles: z
          .number()
          .positive()
          .max(2)
          .describe('Distancia máxima entre frames a la que se sigue al zombie enganchado (el snapshot no lleva ids)'),
      })
      .describe('Apuntado táctil del botón contextual: enganche a lo más cercano en la dirección en que mira'),
    tools: z
      .record(entityId, z.array(z.enum(FARM_VERBS)))
      .refine((t) => HANDS in t, `falta "${HANDS}"`)
      .describe(
        'Verbos de granja que admite cada herramienta: "hands" (las manos) o un arma de data/weapons. ' +
          'Una herramienta que no aparece no hace ninguno',
      ),
    rainPerHour: unit.describe('Humedad que suma una hora de lluvia'),
    evaporation: perSeason.describe('Humedad que pierde por hora un tile a pleno sol, por estación'),
    shadeEvaporation: unit.describe('Fracción de la evaporación que quita la sombra total (1 = no evapora)'),
    waterAmount: unit.describe('Humedad que suma un riego'),
    droughtHours: z.int().positive().describe('Horas seguidas por debajo de su banda hasta que el cultivo se seca'),
    ripeHeat: z
      .strictObject({ spring: factor, summer: factor, autumn: factor, winter: factor })
      .describe('Cuánto más deprisa se pasa un cultivo listo, por estación (1 = primavera: ripeDays tal cual)'),
    overripeAt: unit.describe('Frescura en la planta por debajo de la cual un cultivo listo se ve pasándose'),
    waterBands: perLevel(band).describe('Banda de humedad según la necesidad de agua del cultivo'),
    shadeTolerance: perLevel(unit).describe('Sombra máxima con la que crece, según su necesidad de sol'),
    puddle: z
      .strictObject({
        maxDepth: unit.describe(
          'Agua máxima sobre el suelo: la lluvia que no cabe ni en el suelo ni en el charco se va',
        ),
        minDepth: unit.describe(
          'Agua sobre el suelo a partir de la cual la casilla es un charco (se ve, suena y ahoga)',
        ),
        drownHours: z.int().positive().describe('Horas seguidas bajo un charco hasta que un cultivo se ahoga'),
        splash: z.number().positive().describe('Sonoridad del chapoteo al entrar en un charco'),
        runoff: z
          .number()
          .min(1)
          .max(10)
          .describe('Lluvia que recibe una hondonada por cada unidad que cae: recoge la que escurre de alrededor'),
      })
      .describe('Charcos: la lluvia que el suelo saturado no puede beber queda encima y se va con el drenaje y el sol'),
  })
  .describe('Parámetros de la granja (data/config/farm.json)');

export type FarmConfig = z.infer<typeof farmSchema>;
