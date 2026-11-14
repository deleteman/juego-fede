// Comandos del jugador: se encolan desde fuera y se aplican al inicio del tick.

export type Command =
  | { readonly type: 'noop' }
  /** Dirección del joystick; la sim la sanea (finita, longitud ≤ 1). */
  | { readonly type: 'setMoveIntent'; readonly dx: number; readonly dy: number };

export type CommandType = Command['type'];

/** Código binario de cada comando para el guardado. Nunca reutilizar un código. */
export const COMMAND_OPCODES: Readonly<Record<CommandType, number>> = { noop: 0, setMoveIntent: 1 };

/** Bytes de payload tras el opcode en el guardado. */
export function commandPayloadSize(command: Command): number {
  switch (command.type) {
    case 'noop':
      return 0;
    case 'setMoveIntent':
      return 16;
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
    default:
      return null;
  }
}
