// Textos por idioma: fusiona data/text/<locale>/*.json y exige las mismas claves que el de referencia.
import { join } from 'node:path';
import type { I18n, TextTable } from '../schemas/index.ts';
import { textSchema } from '../schemas/index.ts';
import type { Issue } from './load.ts';
import type { Reader } from './reader.ts';

export function loadTexts(read: Reader, root: string, i18n: I18n | null, issues: Issue[]): Record<string, TextTable> {
  const text: Record<string, TextTable> = {};
  for (const loc of i18n?.locales ?? []) {
    const table: TextTable = {};
    const files = read.jsonFiles(join(root, 'data/text', loc));
    if (files.length === 0) issues.push({ file: `data/text/${loc}/`, path: '', message: 'idioma sin textos' });
    for (const file of files) {
      const part = read.parse(textSchema, file);
      if (part === null) continue;
      for (const [key, value] of Object.entries(part)) {
        if (key in table) issues.push({ file: read.rel(file), path: key, message: 'clave de texto duplicada' });
        table[key] = value;
      }
    }
    text[loc] = table;
  }

  const reference = i18n === null ? undefined : text[i18n.defaultLocale];
  if (i18n === null || reference === undefined) return text;
  for (const loc of i18n.locales) {
    const table = text[loc];
    if (loc === i18n.defaultLocale || table === undefined) continue;
    for (const key of Object.keys(reference)) {
      if (!(key in table)) issues.push({ file: `data/text/${loc}/`, path: key, message: 'falta la traducción' });
    }
    for (const key of Object.keys(table)) {
      if (!(key in reference)) {
        issues.push({ file: `data/text/${loc}/`, path: key, message: `clave que no existe en ${i18n.defaultLocale}` });
      }
    }
  }
  return text;
}
