import { z } from 'zod';
import { entityId } from './common.ts';

const unit = z.number().min(0).max(1);
const loud = z.number().min(0);

export const fireSchema = z
  .strictObject({
    item: entityId.describe('Objeto que se gasta al encender (id de data/items)'),
    stepTicks: z.int().min(1).describe('Ticks entre dos pasos del fuego (propagación y consumo)'),
    burnSteps: z.int().min(1).max(0xffff).describe('Pasos que arde una casilla antes de quedar en ceniza'),
    spreadChance: unit.describe(
      'Probabilidad por paso de prender cada vecino (4 lados) con combustible 1, sin viento ni humedad',
    ),
    windBias: unit.describe(
      'Cuánto empuja el viento: a favor multiplica por 1 + windBias, en contra por 1 − windBias, de lado por 1',
    ),
    moistureResist: z
      .number()
      .min(0)
      .describe('La humedad del suelo frena el fuego: la probabilidad se multiplica por max(0, 1 − humedad × esto)'),
    rainSpread: unit.describe('Multiplica la probabilidad de prender mientras llueve'),
    rainBurnSteps: z
      .int()
      .min(0)
      .describe('Pasos de más que consume cada paso bajo la lluvia (la lluvia lo apaga antes)'),
    fuel: z
      .strictObject({
        wood: unit.describe('Combustible de la madera: troncos y copas de las estructuras de tipo árbol'),
        crop: unit.describe('Combustible de un cultivo en pie'),
        withered: unit.describe('Combustible de los restos de un cultivo marchito'),
      })
      .describe(
        'Combustible por clase; el de la tierra sin labrar es la `flammability` de su suelo. Labrado y vacío = 0',
      ),
    ashHours: z
      .int()
      .min(1)
      .max(0xffff)
      .describe('Horas que una casilla quemada queda en ceniza sin poder volver a arder'),
    maxBurning: z
      .int()
      .min(1)
      .max(0xffff)
      .describe('Casillas ardiendo a la vez en la región; al llenarse no prende ninguna más'),
    airSporeKeep: unit.describe('Fracción de las esporas en el aire que queda en la celda de una casilla que prende'),
    light: z
      .strictObject({
        level: unit.describe('Intensidad de la luz del incendio'),
        radius: z.number().positive().describe('Radio en tiles de la luz con una sola casilla ardiendo'),
        radiusPerTile: z.number().min(0).describe('Tiles de radio que suma cada casilla ardiendo de más'),
        maxRadius: z.number().positive().describe('Techo del radio de la luz'),
      })
      .describe('Luz: una fuente en el centro del incendio que crece con él'),
    sound: z
      .strictObject({
        ignite: loud.describe('Fuerza del pulso de sonido al encender'),
        crackle: loud.describe('Fuerza del crepitar del incendio'),
        crackleSteps: z.int().min(1).describe('Pasos entre dos crepitares'),
      })
      .describe('Sonido: el fuego se oye y llama a los zombies'),
    zombie: z
      .strictObject({
        burnTicks: z.int().min(1).describe('Ticks que arde un zombie que pisa una casilla en llamas hasta consumirse'),
        carryChance: unit.describe(
          'Probabilidad por paso del fuego de que un zombie ardiendo prenda la casilla con combustible que pisa',
        ),
        rainDouse: unit.describe('Probabilidad por paso del fuego de que la lluvia apague a un zombie ardiendo'),
        light: z
          .strictObject({
            level: unit.describe('Intensidad de la luz que lleva un zombie ardiendo'),
            radius: z.number().positive().describe('Radio en tiles de esa luz'),
          })
          .describe('Luz que sigue al zombie mientras arde'),
      })
      .describe('Zombies en llamas: se prenden al pisar el fuego, lo llevan consigo y se consumen'),
  })
  .describe('Fuego: se enciende con cerillas y se propaga por hierba, madera y cultivos (data/config/fire.json)');

export type FireConfig = z.infer<typeof fireSchema>;
