// content:check — valida data/ entero. `--file <ruta desde la raíz del repo>` lo usa el hook check-file.
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatIssues, loadContent } from './load.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '../..');
const argv = process.argv.slice(2);
const fileArg = argv[argv.indexOf('--file') + 1];
const only = argv.includes('--file') && fileArg !== undefined ? relative(root, resolve(repo, fileArg)) : null;

const result = loadContent(root);
if (only !== null && !result.files.includes(only)) {
  console.error(`content:check: ${only} no pertenece a ningún tipo de contenido`);
  process.exit(1);
}
if (!result.ok) {
  console.error(`content:check: ${result.issues.length} problema(s)\n${formatIssues(result.issues)}`);
  process.exit(1);
}
console.log(`content:check ok (${result.files.length} archivos)`);
