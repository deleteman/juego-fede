import { z } from 'zod';

const unit = z.number().min(0).max(1);
const hours = z.number().positive();

export const fieldsSchema = z
  .strictObject({
    cellTiles: z.int().min(1).max(16).describe('Lado de una celda de olor, esporas y luz, en tiles'),
    floor: z.number().positive().describe('Por debajo de este valor una celda de olor o esporas vuelve a 0'),
    smell: z
      .strictObject({
        halfLifeHours: hours.describe('Horas en que el olor se reduce a la mitad sin lluvia'),
        rainHalfLifeHours: hours.describe(
          'Horas en que el olor se reduce a la mitad bajo la lluvia (la lluvia lo borra)',
        ),
        windCellsPerHour: z.number().min(0).describe('Celdas por hora que el viento arrastra el olor'),
        playerPerHour: z.number().min(0).describe('Olor que deja el jugador por hora en su celda'),
      })
      .describe('Olor: campo que el viento arrastra y persiste horas'),
    spores: z
      .strictObject({
        halfLifeHours: hours.describe('Horas en que las esporas en el aire se reducen a la mitad'),
        windCellsPerHour: z.number().min(0).describe('Celdas por hora que el viento arrastra las esporas'),
      })
      .describe('Esporas en el aire; la lluvia no las borra'),
    sound: z
      .strictObject({
        maxPulses: z
          .int()
          .positive()
          .max(1024)
          .describe('Sonidos vivos a la vez; si no caben, el nuevo pisa al más débil'),
        halfLifeTicks: z.number().positive().describe('Ticks en que un sonido se reduce a la mitad'),
        audible: z.number().positive().describe('Intensidad por debajo de la cual un sonido se apaga'),
        tilesPerLoudness: z.number().positive().describe('Radio en tiles por unidad de intensidad al emitirse'),
        speedTilesPerTick: z.number().positive().describe('Tiles por tick que avanza el frente del sonido'),
        wallLoss: unit.describe('Fracción que pasa por cada tile de muro en la línea (0 = muro sordo)'),
        rainMask: unit.describe('Fracción que se oye bajo la lluvia (la lluvia enmascara)'),
      })
      .describe('Sonido: impulso que se expande y decae'),
    light: z
      .strictObject({
        maxSources: z.int().positive().max(1024).describe('Fuentes de luz a la vez'),
      })
      .describe('Luz: línea de visión desde las fuentes, solo de noche'),
  })
  .describe('Parámetros de los campos de estímulo (data/config/fields.json)');

export type FieldsConfig = z.infer<typeof fieldsSchema>;
