# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** tarea 2.2 cerrada (6037960): campos en `world/fields.ts` + `systems/fields.ts` (olor y esporas 4×4 tiles con viento y doble buffer, pulsos de sonido, luz con línea de visión) y sensores en `systems/fields-query.ts`. Guardado v8. Bench 0,045 ms / 0,6 ms; tick completo ~7 µs.

**Siguiente:** 2.3 del plan (leer su línea). Si son los Errantes: primer consumidor de `loudestAt`/`smellAt`/`lightAt` y de la tabla de agentes de 2.1.

**Decisiones vigentes:**
- Viento: `windDir` es de dónde sopla («del norte» = 0 empuja hacia +y). Advección semilagrangiana bilineal; lo que sale del mapa se pierde.
- Lo derivado (buffer de escritura, rejilla de luz, dirty) vive en `fieldScratch(f)` (WeakMap), no en `World`: lo que hay en `World` se guarda y en memoria es idéntico a lo cargado. La luz vale tras el `updateFields` del tick; en bucles por agente leer `fieldScratch(f).light` una vez.
- `updateFields` va el último en `SYSTEMS`. Los emisores (petardos, Gritón) llaman a `emitSound(…, cause)` desde su sistema, que emite su propio evento; el pulso guarda `cause` para que el zombie la cite.
- Sonido: se oye si el frente (age · speedTilesPerTick) llegó y d < radio; nivel lineal con la distancia × wallLoss^muros × rainMask. Tabla llena: el nuevo pisa al más débil.
- Parámetros por tick en `Float64Array` (`fieldTables`): pasar doubles sueltos a funciones no inlineadas asignaba ~100 B/tick.
- Siguen vigentes de 2.1: tabla de agentes y rejilla aún fuera de `World`; se conectan con los Errantes (subir `SCHEMA_VERSION` a 9, capacidad y celda en content).

**Pendientes conocidos:**
- Faltan del GDD: niebla y persianas (luz), sal y agua (olor), nieve que duerme las esporas. El render de los campos aún no existe.
- Balance: en la pradera (base 0,45) la sequía solo mata en verano, y solo si el jugador falta más de ~2 días.
- Crónica: «Vendes … a el buhonero» (falta «al»). El calor no acelera la pudrición en almacenes (GDD, línea 66).
- Sprites: la patata usa los de lechuga; los brotes del tomate y del trigo se parecen.
- Almacenes y estaciones no bloquean el paso; el menú del atardecer no pausa y "Salir" no tiene consecuencias.
- Los menús se reconstruyen a 10 Hz abiertos (asignan, solo UI). Los objetos de un tile se dibujan bajo el jugador.
- Al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de "dejar pasar el tiempo" (sentarse en el porche), nunca un slider.
