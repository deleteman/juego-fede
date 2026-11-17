// Ejecuta un script de comprobación que vive fuera del repo (el scratchpad de la sesión) con acceso a
// `@barbecho/content`, `@barbecho/sim` y `@barbecho/tools`, sin copiarlo al repo.
// Uso: pnpm probe <ruta/al/script.ts> [args…]   (los args quedan en process.argv a partir de [2])
import { existsSync } from 'node:fs';
import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , file, ...rest] = process.argv;
if (file === undefined) {
  console.error('uso: pnpm probe <ruta/al/script.ts> [args…]');
  process.exit(2);
}
const abs = resolve(process.env['INIT_CWD'] ?? process.cwd(), file);
if (!existsSync(abs)) {
  console.error(`probe: no existe ${abs}`);
  process.exit(2);
}
register('./probe-hooks.mjs', import.meta.url);
process.argv = [process.argv[0] ?? 'node', abs, ...rest];
await import(pathToFileURL(abs).href);
