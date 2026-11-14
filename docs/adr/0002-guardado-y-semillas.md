# 0002 — Guardado binario versionado y semillas por sistema

Fecha: 2026-11-14 · Estado: aceptada

## Contexto

La sim tiene que ser determinista (mismo seed + mismos comandos = mismo hash) y el guardado tiene que sobrevivir a cambios de esquema. Además, añadir un sistema no debe cambiar el azar de los demás, y el hash de estado y el guardado no pueden divergir.

## Decisión

`serialize(world)` produce un `ArrayBuffer` binario little-endian con una cabecera (magic `BRBC` + `SCHEMA_VERSION`), y `hashWorld = fnv1a32(serialize(world))`. Cada sistema tiene su propia secuencia xoshiro128**, sembrada con `splitmix32(seed ^ fnv1a32(nombre))`. Su estado vive en el `World` y se serializa ordenado por nombre.

## Alternativas descartadas

- JSON: los floats se redondean al pasar por texto, ocupa más y no encaja con los snapshots `ArrayBuffer` del puente.
- Hash propio recorriendo el estado: es un segundo camino que puede olvidarse de un campo que el guardado sí escribe (o al revés).
- Un único RNG global: añadir o reordenar un sistema cambiaría todas las tiradas posteriores.

## Consecuencias

- Hashear y guardar es la misma operación: lo que no se guarda tampoco cuenta para el determinismo. El estado transitorio (los eventos del tick) queda fuera a propósito.
- Las migraciones son lectores por versión (`readV1`, `readV2`…) que devuelven siempre el `World` actual. Cada campo nuevo sube `SCHEMA_VERSION` y trae su lector y su test de ida y vuelta.
- Los nombres de secuencia son ASCII y como mucho de 255 bytes. Renombrar un sistema cambia su secuencia, igual que cambiar su semilla.
- `hashWorld` reserva un buffer por llamada: no se llama dentro del tick.
