// Comandos del jugador: se encolan desde fuera y se aplican al inicio del tick.

export type Command = { readonly type: 'noop' };

export type CommandType = Command['type'];

/** Código binario de cada comando para el guardado. Nunca reutilizar un código. */
export const COMMAND_OPCODES: Readonly<Record<CommandType, number>> = { noop: 0 };

export function commandFromOpcode(op: number): Command | null {
  switch (op) {
    case 0:
      return { type: 'noop' };
    default:
      return null;
  }
}
