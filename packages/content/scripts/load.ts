// Lee y valida todo data/: lo usan content:check y content:build.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { z } from 'zod';
import {
  configSchema,
  cropSchema,
  i18nSchema,
  SEASONS,
  textSchema,
  weatherSchema,
  type Bundle,
  type Crop,
  type Season,
  type TextTable,
  type WeatherSeason,
} from '../schemas/index.ts';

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

function isComplete(w: Partial<Record<Season, WeatherSeason>>): w is Record<Season, WeatherSeason> {
  return SEASONS.every((s) => w[s] !== undefined);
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

  const weather: Partial<Record<Season, WeatherSeason>> = {};
  for (const file of jsonFiles(join(root, 'data/weather'))) {
    const season = parse(weatherSchema, file);
    if (season === null) continue;
    if (season.id !== basename(file, '.json')) {
      issues.push({
        file: rel(file),
        path: 'id',
        message: `el id "${season.id}" no coincide con el nombre del archivo`,
      });
    }
    weather[season.id] = season;
  }
  for (const season of SEASONS) {
    if (weather[season] === undefined) {
      issues.push({ file: `data/weather/${season}.json`, path: '', message: 'falta el clima de la estación' });
    }
  }

  const worldFile = join(root, 'data/config/world.json');
  const config = existsSync(worldFile) ? parse(configSchema, worldFile) : null;
  if (!existsSync(worldFile)) issues.push({ file: 'data/config/world.json', path: '', message: 'falta el archivo' });

  const i18nFile = join(root, 'data/config/i18n.json');
  const i18n = existsSync(i18nFile) ? parse(i18nSchema, i18nFile) : null;
  if (!existsSync(i18nFile)) issues.push({ file: 'data/config/i18n.json', path: '', message: 'falta el archivo' });

  const text: Record<string, TextTable> = {};
  for (const loc of i18n?.locales ?? []) {
    const table: TextTable = {};
    const files = jsonFiles(join(root, 'data/text', loc));
    if (files.length === 0) issues.push({ file: `data/text/${loc}/`, path: '', message: 'idioma sin textos' });
    for (const file of files) {
      const part = parse(textSchema, file);
      if (part === null) continue;
      for (const [key, value] of Object.entries(part)) {
        if (key in table) issues.push({ file: rel(file), path: key, message: 'clave de texto duplicada' });
        table[key] = value;
      }
    }
    text[loc] = table;
  }

  // Todos los idiomas con exactamente las claves del de referencia.
  const reference = i18n === null ? undefined : text[i18n.defaultLocale];
  if (i18n !== null && reference !== undefined) {
    for (const loc of i18n.locales) {
      const table = text[loc];
      if (loc === i18n.defaultLocale || table === undefined) continue;
      for (const key of Object.keys(reference)) {
        if (!(key in table)) issues.push({ file: `data/text/${loc}/`, path: key, message: 'falta la traducción' });
      }
      for (const key of Object.keys(table)) {
        if (!(key in reference)) {
          issues.push({
            file: `data/text/${loc}/`,
            path: key,
            message: `clave que no existe en ${i18n.defaultLocale}`,
          });
        }
      }
    }
  }

  for (const crop of Object.values(crops)) {
    if (reference !== undefined && !(crop.nameKey in reference)) {
      issues.push({
        file: `data/crops/${crop.id}.json`,
        path: 'nameKey',
        message: `no existe el texto "${crop.nameKey}"`,
      });
    }
  }

  if (issues.length > 0 || config === null || i18n === null || !isComplete(weather)) {
    return { ok: false, issues, files };
  }
  return { ok: true, bundle: { config, i18n, crops, weather, text }, files };
}

export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((i) => `  ${i.file}${i.path === '' ? '' : ` › ${i.path}`}: ${i.message}`).join('\n');
}
