# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** tarea 1.7 cerrada (c6f24e5): jugador scripteado `farmer`, invariantes de monedas, mochila y cosechas, y test de la Crónica de 100 días (cosechas en tres estaciones, pérdidas por sequía, estación y pasado). Hito 1 completo.

**Siguiente:** 2.1. Tabla SoA genérica de agentes con swap-remove e ids estables, y `spatial-hash.ts` con consulta de vecinos por radio y sus benchmarks. Empieza el hito 2 (zombies).

**Decisiones vigentes:**
- Los guiones de `tests/sim` son `(t, world) => Command | null`: leen el mundo sin mutarlo y no guardan estado propio, así que el mismo guion sirve tras guardar y cargar.
- `--player farmer|walker` en `pnpm days` y `pnpm chronicle`, con `farmer` por defecto. `walker` es el caminante de antes.
- El farmer trabaja la parcela x 6–9, y 5–7 (toda labrable) y vende al buhonero. Descansa 3 de cada 7 días (`FARMER_REST`); con menos, en 100 días no hay sequía ni cosechas pasadas.
- El tope del invariante de crecimiento es 2: [1, 2) es una cosecha que se pasa en la planta.
- `Farm.tilled`/`growth`, el ritmo de pasarse y la etiqueta cualitativa del botón siguen como en 1.6 (código y `core/context-action.ts`).

**Pendientes conocidos:**
- Balance: en la pradera (base 0,45) la sequía solo mata en verano, y solo si el jugador falta más de ~2 días. Revisarlo con el hito 3 o cuando haya más suelos.
- Texto de la Crónica: «Vendes … a el buhonero» (falta la contracción «al»).
- El calor de la estación acelera la pudrición en la planta, pero no la de los almacenes (GDD, línea 66).
- La patata crece con sprites de lechuga; los brotes del tomate y del trigo se parecen.
- Los almacenes y estaciones no bloquean el paso. El menú del atardecer no pausa el tiempo y "Salir" no tiene consecuencias.
- Los menús se reconstruyen a 10 Hz mientras están abiertos (asignan objetos, solo en la UI). Los objetos de un tile se dibujan siempre bajo el jugador.
- Al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de "dejar pasar el tiempo" (sentarse en el porche), nunca un slider de velocidad.
