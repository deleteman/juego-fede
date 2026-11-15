// Texto de un evento con su plantilla. La sim no traduce: recibe el traductor de quien muestra el texto.
import type { Content, Translate } from '@barbecho/content';
import type { SimEvent } from '../core/events';
import { CHRONICLE_TEMPLATES } from './index';

/** Texto de un evento, o null si no tiene plantilla. */
export type Describe = (event: SimEvent) => string | null;

/** Traduce con las plantillas; los parámetros `{ key }` se traducen a su vez. */
export function createDescriber(t: Translate, content: Content): Describe {
  return (event) => {
    const line = CHRONICLE_TEMPLATES[event.type]?.(event, content);
    if (line === undefined) return null;
    const params: Record<string, string | number> = {};
    for (const [name, value] of Object.entries(line.params)) {
      params[name] = typeof value === 'object' ? t(value.key) : value;
    }
    return t(line.key, params);
  };
}
