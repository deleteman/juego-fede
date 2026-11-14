// content:build — valida data/ y genera generated/bundle.ts (ignorado por git; nunca editar a mano).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatIssues, loadContent } from './load.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = loadContent(root);
if (!result.ok) {
  console.error(`content:build: ${result.issues.length} problema(s)\n${formatIssues(result.issues)}`);
  process.exit(1);
}

const { bundle } = result;
const cropIds = Object.keys(bundle.crops).sort();
const source = `// Generado por pnpm content:build a partir de data/. No editar a mano.
import type { Bundle } from '../schemas/index.ts';

export type CropId = ${cropIds.map((id) => `'${id}'`).join(' | ') || 'never'};

export const BUNDLE: Bundle = ${JSON.stringify(bundle, null, 2)};
`;

mkdirSync(join(root, 'generated'), { recursive: true });
writeFileSync(join(root, 'generated/bundle.ts'), source);
console.log(`content:build ok (${result.files.length} archivos, ${cropIds.length} cultivos)`);
