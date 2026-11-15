# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** tarea 1.6, entrega (c) (4824fd7). Botón contextual y tecla E (labrar, sembrar con selector de temporada, regar, cosechar, recoger), menús de silo, bodega, prensa, cocina y buhonero con el UI Pack, y menú del atardecer (refugiarse o salir). La tierra labrada se ve bajo el cultivo. Antes: (a) y (b), render, HUD, mapa en color y estructuras.

**Siguiente:** 1.6, entrega (d). Que Fernando juegue una estación en el navegador; con lo que encuentre, pulir y marcar 1.6 en el plan. Candidatos ya vistos: fases tempranas de los cultivos que parecen contornos huecos (revisar los índices `tiny-farm` de `render.json`), y no distinguir "listo" de "marchito".

**Decisiones vigentes:**
- Las reglas del botón viven en la sim (`core/context-action.ts`): game solo calcula el tile delante del jugador (`input/facing.ts`) y despacha. Prioridad: lugar en el tile, luego recoger, cosechar, regar, sembrar, labrar; después el lugar más cercano al alcance; y de noche, refugiarse.
- Una fila de menú mueve o vende todo el objeto (sin elegir cantidad todavía).
- El snapshot v3 lleva mochila y almacenes fijos en entradas de 6 bytes agregadas por (almacén, objeto), y un bit de noche.
- `pickup` (opcode 10) es un comando nuevo: recoge todo el montón del tile, objeto a objeto, hasta llenar la mochila.
- Los menús salen a la izquierda (x = 40, y = 18) para no tapar el HUD; tienen 7 filas por columna como máximo.
- Smoke: `data-menu` en `<body>` dice qué menú hay abierto.
- Ritmo (a3aa233): día de 6 min, growthDays a la mitad, lluvia 0,04/h; tinte azul de encharcado (7c6ca85). Presupuesto de asignaciones por hora de juego (≤ 250 B).

**Pendientes conocidos:**
- Los almacenes y estaciones no bloquean el paso: el jugador se pone encima del silo o de la prensa.
- El menú del atardecer no pausa el tiempo; "Salir" no tiene consecuencias todavía.
- Los menús se reconstruyen a 10 Hz mientras están abiertos: asignan objetos, pero solo en la UI y no en el tick.
- Los objetos de un solo tile siempre se dibujan bajo el jugador (no hay orden por fila).
- El `(vacío)` queda unos píxeles más metido que las cabeceras de columna.
- Revisar al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de "dejar pasar el tiempo" (sentarse en el porche, interrumpible por errantes o lluvia), nunca un slider de velocidad.
