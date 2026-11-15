// Comandos del jugador: se encolan desde fuera y se aplican al inicio del tick.

/** Acción sobre un tile (x, y) del mapa; la sim comprueba el alcance desde el jugador. */
type TileCommand<T extends string> = { readonly type: T; readonly x: number; readonly y: number };

export type Command =
  | { readonly type: 'noop' }
  /** Dirección del joystick; la sim la sanea (finita, longitud ≤ 1). */
  | { readonly type: 'setMoveIntent'; readonly dx: number; readonly dy: number }
  | TileCommand<'till'>
  /** `crop` es el id de content (p. ej. 'wheat'). */
  | (TileCommand<'plant'> & { readonly crop: string })
  | TileCommand<'water'>
  | TileCommand<'harvest'>;

export type CommandType = Command['type'];

/** Código binario de cada comando para el guardado. Nunca reutilizar un código. */
export const COMMAND_OPCODES: Readonly<Record<CommandType, number>> = {
  noop: 0,
  setMoveIntent: 1,
  till: 2,
  plant: 3,
  water: 4,
  harvest: 5,
};

const TILE_TYPES = ['till', 'plant', 'water', 'harvest'] as const;

/** Bytes de payload tras el opcode en el guardado. */
export function commandPayloadSize(command: Command): number {
  switch (command.type) {
    case 'noop':
      return 0;
    case 'setMoveIntent':
      return 16;
    case 'plant':
      return 4 + 1 + Math.min(255, command.crop.length);
    case 'till':
    case 'water':
    case 'harvest':
      return 4;
  }
}

export function writeCommand(view: DataView, o: number, command: Command): number {
  view.setUint8(o++, COMMAND_OPCODES[command.type]);
  switch (command.type) {
    case 'noop':
      return o;
    case 'setMoveIntent':
      view.setFloat64(o, command.dx, true);
      view.setFloat64(o + 8, command.dy, true);
      return o + 16;
    case 'till':
    case 'plant':
    case 'water':
    case 'harvest': {
      // Coordenadas de tile: enteros 0–65535 (fuera de rango se rechaza al aplicar, no al guardar).
      view.setUint16(o, command.x & 0xffff, true);
      view.setUint16(o + 2, command.y & 0xffff, true);
      o += 4;
      if (command.type !== 'plant') return o;
      const len = Math.min(255, command.crop.length);
      view.setUint8(o++, len);
      for (let i = 0; i < len; i++) view.setUint8(o++, command.crop.charCodeAt(i) & 0x7f);
      return o;
    }
  }
}

/** Lee un comando en `o`; devuelve null si el opcode es desconocido. */
export function readCommand(view: DataView, o: number): { command: Command; next: number } | null {
  const op = view.getUint8(o++);
  switch (op) {
    case 0:
      return { command: { type: 'noop' }, next: o };
    case 1:
      return {
        command: { type: 'setMoveIntent', dx: view.getFloat64(o, true), dy: view.getFloat64(o + 8, true) },
        next: o + 16,
      };
    case 2:
    case 3:
    case 4:
    case 5: {
      const x = view.getUint16(o, true);
      const y = view.getUint16(o + 2, true);
      o += 4;
      const type = TILE_TYPES[op - 2] ?? 'till';
      if (type !== 'plant') return { command: { type, x, y }, next: o };
      const len = view.getUint8(o++);
      let crop = '';
      for (let i = 0; i < len; i++) crop += String.fromCharCode(view.getUint8(o++));
      return { command: { type, x, y, crop }, next: o };
    }
    default:
      return null;
  }
}
