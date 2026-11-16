# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.5b1 Cal y fuego, simulación (ca271ab). Comandos `buy`, `lime` e `ignite`; el buhonero vende cal y cerillas (`vendors/*.sells`, objetos `kind: tool`). Sistema `systems/fire.ts` (estado en `world/fire.ts`, tablas en `fire-tables.ts`, comandos en `tool-commands.ts`), `config/fire.json`, cal en `mycelium.lime`, guardado v12. La Crónica cuenta `fire.ignited → fire.spread → crop.burned`, `fire.out`, `mycelium.limed` y `mycelium.cleared`. La 2.5 sigue abierta.

**Siguiente:** 2.5b2, vista y efectos. Un byte por casilla en el snapshot v6 (ardiendo, ceniza, encalado). Pool en `packages/game/src/render/fx` disparado por cambios entre snapshots: chispas y humo mientras arde, ceniza al apagarse, polvo al encalar, esporas al brotar un nodo. Acciones contextuales para encender y encalar (con cerillas o cal en la mochila) y para comprar al buhonero. Hecho cuando se ve en el juego; entonces se marca la 2.5. Después, la 2.5c (Leer el suelo).

**Decisiones vigentes:**
- Combustible: el suelo sin labrar arde según su `flammability` (pradera 0,7; marga 0,2; grava 0). Lo que tapa una estructura es madera. Un cultivo y sus restos tienen su propio combustible. Labrado y vacío = 0: labrar es el cortafuegos.
- `fire.spread` solo se emite cuando el fuego cambia de clase de combustible (de la hierba al trigo); dentro de la misma clase hereda la causa. Así la Crónica no se inunda.
- `spreadChance` 0,08 (con pradera el fuego es supercrítico): mediana de 27 casillas por cerilla, p90 947. Con 0,1 la mediana subía a 335. Está pendiente del OK de Fernando.
- La luz del incendio es una sola fuente en su centro (causa = `fire.episode`) y solo se mueve cuando cambian su tile central o su radio entero; `rebuildLight` es caro.
- Los tests del fuego usan `spreadChance` 0,3 propio: miran la mecánica, no el balance.
- La cal deja `lime.hours` horas sin hongo (objetivo 0) y se gasta también en invierno. El comando cae a la hora en punto: esa hora ya cuenta.

**Pendientes conocidos:**
- Los árboles no se queman del todo: el terreno es inmutable, así que la madera vuelve a arder tras `ashHours`.
- Iconos provisionales: cal = saco de harina (`tiny-farm:74`), cerillas = aceite (`tiny-farm:72`).
- Con un incendio, `updateZombies` reserva unos 870 B por hora de juego (acuden a la luz y al ruido). `pnpm bench:alloc` no ejercita el fuego; falta un escenario con incendio.
- Siguen de 2.5a: con el seed 7 el primer otoño es seco (para ver nodos, `?new=1&seed=6`); no hay cadáveres; el nodo no tiene sprite propio; la baseline de `tick.bench.ts` es vieja: regrabarla.
- Siguen de 2.3/2.2: sin colisión con muros ni combate; snapshot sin ids; niebla, sal y nieve; silbar de noche sin botón.
