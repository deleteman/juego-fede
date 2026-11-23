// `?backpack=firewood:10,potato:3` (solo devTools): qué meter en la mochila al arrancar, para probar sin recolectar.
// Aquí solo se parte el texto; si el objeto existe y cuánto cabe lo decide la sim (grantCarried).

/** Pares (id, unidades) del parámetro; ignora las entradas mal formadas o con unidades ≤ 0. */
export function parseBackpack(param: string | null): [string, number][] {
  if (param === null) return [];
  const out: [string, number][] = [];
  for (const entry of param.split(',')) {
    const [id = '', qty = ''] = entry.trim().split(':');
    const n = Math.floor(Number(qty));
    if (id !== '' && Number.isFinite(n) && n > 0) out.push([id, n]);
  }
  return out;
}
