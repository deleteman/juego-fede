// Plantillas de la Crónica: evento → clave de texto + parámetros. La sim no traduce; game y tools sí.
import type { SimEvent } from '../core/events';

/** Un parámetro es un valor ya listo o una clave de texto que el traductor resuelve (p. ej. el nombre de la estación). */
export type ChronicleParam = number | string | { readonly key: string };

export type ChronicleLine = { readonly key: string; readonly params: Readonly<Record<string, ChronicleParam>> };

export type ChronicleTemplate = (event: SimEvent) => ChronicleLine;
