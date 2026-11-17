# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.6e1 herramientas con verbo (89db479). `content farm.tools` dice qué verbos de granja (`FARM_VERBS`, exportado de content) admite cada herramienta: `hands` siembra, riega, cosecha, recoge, encala y prende; `shovel` labra; `axe` está vacío. Las labores de tile llevan `tool`. `applyQueued` las filtra con `checkTool` (`systems/tool-verbs.ts`) y, si no encaja, emite `tool.rejected [wrongTool|unknownTool, verbo, toolCode]`; la Crónica dice «Con la pala no se cosecha.». `contextAction(…, tool)` ofrece solo lo que admite la herramienta en mano; si el estado del tile pide otra cosa, no ofrece nada en ese tile. Guardado v18: la cola guarda la herramienta, y en los v17 se lee pala para labrar y manos para el resto. En game, el selector (`HELD` en `weapon-chip.ts`) empieza en las manos (`custom:hands`) y luego recorre el kit.

**Siguiente:** 2.6e2 Hacha y leña. Añadir la marca `tree` al terreno al compilar el contenido (`scripts/terrain.ts` ya conoce los `baseTiles` de los árboles) y el verbo `chop` en `FARM_VERBS` (al final) y en `farm.tools.axe`. Con el hacha junto a un árbol se tala. Lo que pidió Fernando: el árbol desaparece con un *puff* y en su sitio queda un montón de leña, sin animación de caída. Hace falta estado mutable de árboles talados (que se guarda) y que se actualicen la sombra, `blocked` y el combustible del fuego. Después, cerrar 2.6e en el plan y pasar a 2.7.

**Decisiones vigentes:**
- La herramienta viaja en el comando; la sim no guarda qué se lleva en la mano. Cada herramienta hace solo sus verbos.
- Con el tirachinas, el petardo o el hacha no se hace ninguna labor: el botón abre, duerme o silba, y si se arrastra, lanza.
- Un zombie al alcance del arma cuerpo a cuerpo en mano gana a la labor («Golpear»). Con las manos no se golpea.
- `noise` de un arma = ruido donde cae; quien lanza no suena. Agarrado se rechaza todo menos `struggle`.
- Los efectos de combate salen de eventos o del snapshot; game nunca deduce qué pasó.

**Pendientes conocidos:**
- No hay aviso diegético cuando se rechaza un verbo por la herramienta: el botón nunca lo ofrece, así que solo llega con comandos de fuera de la UI. La Crónica sí lo cuenta.
- El labrado recién hecho se ve como una mancha marrón suave, más pequeña y clara que las parcelas del mapa; no se leen surcos.
- Efectos de proyectiles revisados solo en capturas headless; toca ajustarlos a ojo en el teléfono.
- La baseline de bench está vieja (avisos de +44 % a +3.756 % sin cambios reales): regrabarla. `bench:alloc` no tiene escenarios de combate.
- La granja es un imán (~13 agarrones en 5 días en el seed 7): no calibrar hasta tener trampas y muros.
- Siguen de antes: el petardo sin mecha; nada choca con muros; riesgo de estación sin hordas; 0 monedas al empezar; silbar de noche sin botón.
