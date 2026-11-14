// Argumentos comunes de las herramientas headless: `pnpm days -- --days 30 --seed 7`.
import { parseArgs } from 'node:util';

export type RunArgs = { days: number; seed: number; flags: Record<string, string | boolean | undefined> };

/** `extra` declara opciones propias de cada herramienta; `--` suelto (lo que deja pnpm) se ignora. */
export function parseRunArgs(
  argv: readonly string[],
  extra: Record<string, { type: 'string' | 'boolean' }> = {},
): RunArgs {
  const { values } = parseArgs({
    args: argv.filter((a) => a !== '--'),
    options: { days: { type: 'string', default: '1' }, seed: { type: 'string', default: '7' }, ...extra },
    strict: true,
  });
  const days = Number(values.days);
  const seed = Number(values.seed);
  if (!Number.isInteger(days) || days < 1) throw new Error(`--days debe ser un entero ≥ 1 (recibido ${values.days})`);
  if (!Number.isInteger(seed) || seed < 0) throw new Error(`--seed debe ser un entero ≥ 0 (recibido ${values.seed})`);
  return { days, seed: seed >>> 0, flags: values };
}
