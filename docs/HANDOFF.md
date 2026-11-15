# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** tarea 1.6 cerrada con la entrega (d): 8266545 (restos marchitos y fases de cultivo distintas), 8b643f4 (la cosecha lista se pasa y se pudre; la etiqueta del botón lee el estado del cultivo) y 036dadf (la etiqueta no se sale de la pantalla).

**Siguiente:** 1.7. Script `farmer` en `tests/sim/scripted-player.ts` que siembra, riega, cosecha a tiempo y vende; invariantes nuevos; `/day100` en verde con una Crónica de cosechas y pérdidas (sequía, estación, pasado).

**Decisiones vigentes:**
- `Farm.tilled`: 0 = sin labrar, 1 = labrado, 2 = restos marchitos (`TILLED`). Labrar sobre restos los entierra (`soil.tilled` lleva actors[1] = 1). Sembrar y regar exigen 1.
- `Farm.growth`: [0, 1) creciendo, 1 = listo, (1, 2) pasándose (frescura en la planta = 2 − growth), 2 = se pudre (`WITHER.overripe`). Cosechar da el objeto con esa frescura.
- Ritmo de pasarse: `crop.ripeDays` × `farm.ripeHeat[estación]`; `farm.overripeAt` marca el flag `overripe` (bit 7) del snapshot. Los bits de flags de la granja ya están todos usados (0–7).
- La etiqueta del botón es cualitativa («tomate: creciendo, con sed»), nunca números. Afinarla queda para la habilidad Agricultura.
- Las reglas del botón viven en la sim (`core/context-action.ts`); game solo calcula el tile y despacha.
- Ritmo (a3aa233): día de 6 min, growthDays a la mitad, lluvia 0,04/h.

**Pendientes conocidos:**
- El calor de la estación acelera la pudrición en la planta, pero no la de los almacenes (GDD, línea 66).
- La patata crece con sprites de lechuga (la hoja no trae patata); los brotes del tomate y del trigo se parecen entre sí.
- Los almacenes y estaciones no bloquean el paso. El menú del atardecer no pausa el tiempo y "Salir" no tiene consecuencias.
- Los menús se reconstruyen a 10 Hz mientras están abiertos (asignan objetos, solo en la UI).
- Los objetos de un solo tile se dibujan siempre bajo el jugador (no hay orden por fila).
- Revisar al cerrar el hito 2: si esperar la cosecha sigue vacío, proponer un verbo de "dejar pasar el tiempo" (sentarse en el porche), nunca un slider de velocidad.
