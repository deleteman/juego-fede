// Lectura de JSON con validación zod que acumula problemas por archivo y campo.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { z } from 'zod';
import type { Issue } from './load.ts';

export type Reader = {
  readonly rel: (file: string) => string;
  readonly jsonFiles: (dir: string) => string[];
  /** Valida un archivo; null si no parsea o no valida (los problemas quedan en `issues`). */
  readonly parse: <T>(schema: z.ZodType<T>, file: string) => T | null;
  /** Un archivo obligatorio desde la raíz de content. */
  readonly single: <T>(schema: z.ZodType<T>, relPath: string) => T | null;
  /** Una entidad por archivo en `relDir`, con `id` igual al nombre del archivo. */
  readonly entities: <T extends { id: string }>(schema: z.ZodType<T>, relDir: string) => Record<string, T>;
};

export function createReader(root: string, issues: Issue[], files: string[]): Reader {
  const rel = (file: string): string => file.slice(root.length + 1);
  const jsonFiles = (dir: string): string[] =>
    existsSync(dir)
      ? readdirSync(dir)
          .filter((f) => f.endsWith('.json'))
          .sort()
          .map((f) => join(dir, f))
      : [];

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

  return {
    rel,
    jsonFiles,
    parse,
    single(schema, relPath) {
      const file = join(root, relPath);
      if (existsSync(file)) return parse(schema, file);
      issues.push({ file: relPath, path: '', message: 'falta el archivo' });
      return null;
    },
    entities(schema, relDir) {
      const out: Record<string, (typeof schema)['_output']> = {};
      for (const file of jsonFiles(join(root, relDir))) {
        const entity = parse(schema, file);
        if (entity === null) continue;
        if (entity.id !== basename(file, '.json')) {
          issues.push({
            file: rel(file),
            path: 'id',
            message: `el id "${entity.id}" no coincide con el nombre del archivo`,
          });
        }
        out[entity.id] = entity;
      }
      return out;
    },
  };
}
