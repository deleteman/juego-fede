#!/usr/bin/env node
// PostToolUse hook (Edit|Write): valida SOLO el archivo tocado y devuelve errores compactos.
// - .ts/.tsx en packages/ o tests/: eslint del archivo + tsc --noEmit del paquete (incremental).
// - .json en packages/content/data: validación del contenido.
// Exit 2 con stderr corto = Claude ve el error sin leer logs enteros. Exit 0 = silencio.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const MAX_LINES = 20;

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path;
if (!filePath) process.exit(0);

const abs = path.resolve(root, filePath);
const rel = path.relative(root, abs).replaceAll('\\', '/');
if (!existsSync(abs)) process.exit(0);

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

function compact(text) {
  const lines = text
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l && !/^\s*(npm|pnpm) (WARN|ERR)/.test(l) && !/^> /.test(l));
  const head = lines.slice(0, MAX_LINES);
  const more = lines.length - head.length;
  return head.join('\n') + (more > 0 ? `\n… ${more} líneas más (corre el comando para verlas)` : '');
}

function fail(title, out) {
  process.stderr.write(`${title}\n${compact(out)}\n`);
  process.exit(2);
}

const pkgMatch = rel.match(/^(packages\/[^/]+|tests)\//);

if (/\.(ts|tsx)$/.test(rel) && pkgMatch) {
  const lint = run('pnpm', ['exec', 'eslint', '--no-warn-ignored', rel]);
  if (!lint.ok) fail(`ESLint en ${rel}:`, lint.out);

  const pkgDir = pkgMatch[1];
  const tsconfig = path.join(root, pkgDir, 'tsconfig.json');
  if (existsSync(tsconfig)) {
    const tsc = run('pnpm', [
      'exec',
      'tsc',
      '--noEmit',
      '--incremental',
      '--pretty',
      'false',
      '-p',
      path.join(pkgDir, 'tsconfig.json'),
    ]);
    if (!tsc.ok) fail(`Typecheck en ${pkgDir}:`, tsc.out);
  }
  process.exit(0);
}

if (/^packages\/content\/data\/.*\.json$/.test(rel)) {
  const check = run('pnpm', ['--filter', '@barbecho/content', 'run', 'check', '--', '--file', rel]);
  if (!check.ok) fail(`Contenido inválido en ${rel}:`, check.out);
  process.exit(0);
}

process.exit(0);
