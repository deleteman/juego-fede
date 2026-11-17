// Hook de resolución de `pnpm probe`: los imports `@barbecho/*` de un script de fuera del repo (scratchpad)
// se resuelven como si los hiciera packages/tools, que tiene los paquetes del workspace como dependencias.
const TOOLS = import.meta.url;

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@barbecho/')) return nextResolve(specifier, { ...context, parentURL: TOOLS });
  return nextResolve(specifier, context);
}
