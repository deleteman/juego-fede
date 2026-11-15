import { z } from 'zod';

const speed = z.number().min(0).max(1);
const tiles = z.number().positive();

const erranteSchema = z
  .strictObject({
    driftSpeed: speed.describe('Tiles por tick mientras deriva sin estímulo'),
    investigateSpeed: speed.describe('Tiles por tick yendo hacia algo que oyó u olió, o siguiendo al rebaño'),
    chaseSpeed: speed.describe('Tiles por tick persiguiendo al jugador que ve'),
    driftTurn: z.number().min(0).max(Math.PI).describe('Giro máximo por tick al derivar, en radianes'),
    hearing: z.number().positive().describe('Nivel mínimo de sonido que le hace ir a investigar'),
    smell: z.number().positive().describe('Olor mínimo en su celda que le hace seguir el rastro'),
    sporeLure: z
      .number()
      .min(0)
      .describe('Diferencia mínima de esporas con una celda vecina para derivar hacia ella (el micelio atrae)'),
    sightTiles: tiles.describe('Distancia a la que ve al jugador de día con línea de visión limpia'),
    nightSightLight: z.number().min(0).describe('Luz mínima en la celda del jugador para verlo de noche'),
    memoryTicks: z.int().positive().describe('Ticks que recuerda el último punto de interés antes de volver a derivar'),
    arriveTiles: tiles.describe('A esta distancia del punto de interés deja de avanzar y merodea'),
    herdTiles: tiles.describe('Radio en que copia el objetivo de un vecino que investiga o persigue'),
  })
  .describe('Errante: lento, deriva hacia el micelio y sigue estímulos');

export const zombiesSchema = z
  .strictObject({
    capacity: z.int().positive().max(65536).describe('Máximo de zombies vivos en la región activa'),
    gridCellTiles: z.int().min(1).max(32).describe('Lado de la celda de la rejilla espacial de vecinos, en tiles'),
    spawn: z
      .strictObject({
        count: z.int().min(0).describe('Errantes que aparecen al empezar la partida'),
        minDistanceTiles: z.number().min(0).describe('Distancia mínima al jugador al aparecer'),
      })
      .describe('Población inicial de la región'),
    errante: erranteSchema,
  })
  .describe('Parámetros de los zombies (data/config/zombies.json)');

export type ZombiesConfig = z.infer<typeof zombiesSchema>;
