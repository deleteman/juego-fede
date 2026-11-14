#!/usr/bin/env node
// PreToolUse hook (Edit|Write): bloquea escrituras en archivos generados o que no se tocan a mano.
// Exit 2 = bloquear; el texto de stderr vuelve a Claude como motivo.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0); // sin input legible, no bloquear
}

const filePath = input?.tool_input?.file_path;
if (!filePath) process.exit(0);

const rel = path.relative(root, path.resolve(root, filePath)).replaceAll('\\', '/');

const blocked = [
  { re: /(^|\/)node_modules\//, why: 'node_modules no se edita' },
  { re: /(^|\/)dist\//, why: 'dist/ es salida de build; cambia la fuente' },
  { re: /^packages\/content\/generated\//, why: 'bundle generado; edita data/ o schemas/ y corre pnpm content:build' },
  { re: /^pnpm-lock\.yaml$/, why: 'el lockfile lo escribe pnpm' },
  { re: /^apps\/mobile\/(android|ios)\//, why: 'proyectos nativos: cambia capacitor.config.ts o usa pnpm mobile:sync' },
  { re: /\.(png|ase|aseprite|ogg|m4a)$/i, why: 'binario: se produce con Aseprite o el pipeline de audio' },
  { re: /^\.bench\//, why: 'resultados de bench; usa pnpm bench:baseline' },
];

for (const { re, why } of blocked) {
  if (re.test(rel)) {
    process.stderr.write(`Bloqueado: ${rel}. ${why}.\n`);
    process.exit(2);
  }
}

process.exit(0);
