// Lee y valida todo data/: lo usan content:check y content:build.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { z } from 'zod';
import { configSchema, cropSchema, textSchema, type Bundle, type Crop, type TextTable } from '../schemas/index.ts';

export type Issue = { file: string; path: string; message: string };
export type LoadResult =
  { ok: true; bundle: Bundle; files: string[] } | { ok: false; issues: Issue[]; files: string[] };

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(dir, f));
}

export function loadContent(root: string): LoadResult {
  const issues: Issue[] = [];
  const files: string[] = [];
  const rel = (file: string): string => file.slice(root.length + 1);

  function parse<T>(schema: z.ZodType<T>, file: string): T | null {
    files.push(rel(file));
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      issues.push({ file: rel(file), path: '', message: `JSON inválido: ${(e as Error).message}` });
      return null;
    }
    const result = schema.safeParse(raw);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      issues.push({ file: rel(file), path: issue.path.join('.'), message: issue.message });
    }
    return null;
  }

  const crops: Record<string, Crop> = {};
  for (const file of jsonFiles(join(root, 'data/crops'))) {
    const crop = parse(cropSchema, file);
    if (crop === null) continue;
    if (crop.id !== basename(file, '.json')) {
      issues.push({ file: rel(file), path: 'id', message: `el id "${crop.id}" no coincide con el nombre del archivo` });
    }
    crops[crop.id] = crop;
  }

  const worldFile = join(root, 'data/config/world.json');
  const config = existsSync(worldFile) ? parse(configSchema, worldFile) : null;
  if (!existsSync(worldFile)) issues.push({ file: 'data/config/world.json', path: '', message: 'falta el archivo' });

  const text: TextTable = {};
  for (const file of jsonFiles(join(root, 'data/text'))) {
    const table = parse(textSchema, file);
    if (table === null) continue;
    for (const [key, value] of Object.entries(table)) {
      if (key in text) issues.push({ file: rel(file), path: key, message: 'clave de texto duplicada' });
      text[key] = value;
    }
  }

  for (const crop of Object.values(crops)) {
    if (!(crop.nameKey in text)) {
      issues.push({
        file: `data/crops/${crop.id}.json`,
        path: 'nameKey',
        message: `no existe el texto "${crop.nameKey}"`,
      });
    }
  }

  if (issues.length > 0 || config === null) return { ok: false, issues, files };
  return { ok: true, bundle: { config, crops, text }, files };
}

export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((i) => `  ${i.file}${i.path === '' ? '' : ` › ${i.path}`}: ${i.message}`).join('\n');
}
