// Corte de texto en líneas para el layout: salta por palabras, parte una palabra que no cabe sola y, si se pasa del
// número de líneas, corta la última con «…». Nunca devuelve una línea más ancha que `maxW`.

export type Measure = {
  readonly lineHeight: number;
  width(s: string): number;
};

const ELLIPSIS = '…';

/** Deja en `out` (vaciado antes) las líneas de `value` que caben en `maxW`, como mucho `maxLines`. */
export function wrapText(value: string, maxW: number, maxLines: number, m: Measure, out: string[]): void {
  out.length = 0;
  if (maxLines <= 0 || maxW <= 0) return;
  for (const para of value.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const candidate = line === '' ? word : `${line} ${word}`;
      if (m.width(candidate) <= maxW) {
        line = candidate;
        continue;
      }
      if (line !== '') out.push(line);
      // La palabra sola no cabe: se parte por caracteres.
      let rest = word;
      while (m.width(rest) > maxW) {
        let n = rest.length - 1;
        while (n > 0 && m.width(rest.slice(0, n)) > maxW) n--;
        if (n === 0) {
          // Ni un carácter cabe: no hay nada que pintar.
          out.length = 0;
          return;
        }
        out.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
      line = rest;
    }
    out.push(line);
    if (out.length > maxLines) break;
  }
  if (out.length <= maxLines) return;
  out.length = maxLines;
  out[maxLines - 1] = ellipsize(out[maxLines - 1] ?? '', maxW, m);
}

/** Recorta `line` por el final hasta que `line…` cabe en `maxW`. */
export function ellipsize(line: string, maxW: number, m: Measure): string {
  let s = line.trimEnd();
  while (s !== '' && m.width(s + ELLIPSIS) > maxW) s = s.slice(0, -1).trimEnd();
  return m.width(s + ELLIPSIS) <= maxW ? s + ELLIPSIS : '';
}
