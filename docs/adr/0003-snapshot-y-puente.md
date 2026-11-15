# 0003 — Snapshot binario y buffers en ping-pong

Fecha: 2026-11-14 · Estado: aceptada

## Contexto

El worker publica el estado visible a 10 Hz y el render lo interpola a 60 fps. Mandar objetos por `postMessage` cuesta un clonado estructurado y genera basura en cada tick, que en el WebView del teléfono se nota como tirones.

## Decisión

Cada tick, la sim escribe el snapshot con `writeSnapshot(world, buf)` en un `ArrayBuffer` de layout fijo y versionado, y el worker lo transfiere al hilo principal. El cliente lo copia a dos frames reutilizables (anterior y actual) y devuelve el buffer al worker en ese mismo momento. El worker mantiene un pool pequeño: si no le queda ningún buffer libre, se salta la publicación de ese tick en lugar de reservar otro.

Layout v1 (little-endian, 16 bytes): `version u16 · reservado u16 · tick u32 · playerX f32 · playerY f32`.

## Alternativas descartadas

- Objetos JSON por tick: clonado y basura constantes.
- `SharedArrayBuffer`: exige COOP/COEP, que complica el WebView de Capacitor, y obliga a sincronizar a mano.
- Reservar un buffer nuevo por tick: es basura igual, solo que más grande.

## Consecuencias

- El layout lo definen la escritura y la lectura de `sim`; `game` solo lee los frames ya copiados. Cada campo nuevo sube `SNAPSHOT_VERSION`.
- El render muestra el estado con un tick de retraso (100 ms) a cambio de interpolar sin saltos.
- Cuando lleguen agentes, el layout pasa a tener tamaño variable (cabecera + tablas por tipo) y el pool reserva según el presupuesto de agentes de content.

## Adenda 2026-11-15 (tarea 1.5): guardado y ciclo de vida

- `init` lleva el guardado y la copia del día anterior (`ArrayBuffer` transferidos). El host prueba uno, luego el otro, luego partida nueva, y responde `loaded { source, day }`.
- El worker manda `save { buf, rotate, day }`: con `rotate` al amanecer (al ver `day.dawn` en los eventos del tick) y sin él cuando el hilo principal pide `save` al pasar a segundo plano. Quien escribe es el hilo principal, porque el plugin Filesystem de Capacitor no existe en el worker.
- `pause` y `resume` paran el reloj del worker; al reanudar se crea un paso fijo nuevo para no recuperar en ráfaga el tiempo en segundo plano.

## Adenda 2026-11-15 (tarea 1.6a): snapshot v2

- Tamaño fijo por mapa: cabecera de 32 bytes (tick, jugador, monedas, flags de sueño y lluvia, viento, tamaño del mapa), 2 bytes por tile (cultivo como índice en `content.cropOrder` + flags de fase, labrado, sed y pila en el suelo), la mochila agregada por objeto (32 entradas) y los trabajos de las estaciones (8). El layout exacto está en la cabecera de `sim/core/snapshot.ts`.
- Los índices de content (cultivos, objetos, estaciones, recetas) viajan en el snapshot porque cliente y worker comparten el mismo bundle; el guardado, en cambio, guarda ids.
- Los eventos de cada tick con eventos van en un mensaje `events` aparte: son pocos por día y alimentan avisos y Crónica. Mientras el jugador duerme, el host avanza la noche a ráfagas (`SLEEP_BURST` ticks por llamada) sin snapshots intermedios.
