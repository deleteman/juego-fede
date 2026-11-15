# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** tarea 2.1 cerrada (feb188b): `world/agents.ts` (tabla SoA, swap-remove, ids estables slot+generación) y `core/spatial-hash.ts` (counting sort, `queryRadius` sin asignar), con tests y benchmarks. Con 1.000 agentes: tabla 6 µs, rejilla 0,09 ms.

**Siguiente:** 2.2. Campos: sonido como eventos con radio, decaimiento y oclusión; olor y esporas en rejillas de 4×4 tiles con advección por viento y doble buffer; luz nocturna con línea de visión. Property tests + `fields.bench.ts`.

**Decisiones vigentes:**
- La tabla de agentes y la rejilla aún no están en `World` ni en la serialización. Se conectan con el primer tipo de agente (los Errantes); entonces se sube `SCHEMA_VERSION` con su migración y se pone la capacidad (300) y el tamaño de celda en content.
- Id = generación (15 bits) · 2¹⁶ + slot: cabe en un Int32 positivo, máx. 65.536 agentes por tabla. `NO_AGENT = -1`.
- `queryRadius` devuelve filas, no ids: valen hasta el siguiente spawn/remove o rebuild. Orden determinista (celdas por filas, fila ascendente dentro de la celda). Fuera del mapa se agrupa en la celda del borde.
- Los guiones de `tests/sim` son `(t, world) => Command | null`, sin estado propio. `--player farmer|walker` en `pnpm days`/`chronicle`.

**Pendientes conocidos:**
- Balance: en la pradera (base 0,45) la sequía solo mata en verano, y solo si el jugador falta más de ~2 días.
- Texto de la Crónica: «Vendes … a el buhonero» (falta la contracción «al»).
- El calor de la estación acelera la pudrición en la planta, pero no la de los almacenes (GDD, línea 66).
- La patata crece con sprites de lechuga; los brotes del tomate y del trigo se parecen.
- Los almacenes y estaciones no bloquean el paso. El menú del atardecer no pausa el tiempo y "Salir" no tiene consecuencias.
- Los menús se reconstruyen a 10 Hz mientras están abiertos (asignan objetos, solo en la UI). Los objetos de un tile se dibujan siempre bajo el jugador.
- Al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de "dejar pasar el tiempo" (sentarse en el porche), nunca un slider de velocidad.
