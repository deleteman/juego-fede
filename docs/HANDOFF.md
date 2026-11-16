# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.5b2 Cal y fuego, vista y efectos (e23d642). Con esto la 2.5 queda cerrada. Snapshot v6 con un byte de suelo por casilla (`GROUND_FLAG`: ardiendo, ceniza, encalado). `contextAction` ofrece `lime`/`ignite` y, si caben varias labores, `choose` con bits `CHOICE`, que abre un menú. El buhonero muestra una columna «Te vende». En `game/src/render/fx`: `ground-diff.ts` (detector puro), `particles.ts` (pool en anillo), `flames.ts` (llamas animadas, 99e88e1) y `ground-fx.ts`. La ceniza y la cal se pintan en una capa de `farm-view`.

**Siguiente:** 2.5c Leer el suelo. Sombra pintada desde `terrain.shade`, humedad por tile en el snapshot (v7) y charcos como estado de la sim, con ondas y huellas en pool. Para las partículas, reutilizar `render/fx/particles.ts`.

**Decisiones vigentes:**
- Botón contextual: si en el tile cabe una sola labor, se hace directamente; si caben varias (labrar, encalar o prender), se abre un menú para elegir. Encalar y prender solo se ofrecen en suelo sin labrar, en restos o en un nodo; en un cultivo o en tierra labrada, no.
- La compra al buhonero es de una en una. Una fila sin monedas suficientes sale como informativa.
- El detector no dispara nada en el primer frame, para que al cargar una partida no salgan ráfagas de lo que ya estaba.
- Partículas: un máximo de 40 casillas ardiendo emiten a la vez. Cuando el pool se llena (320), la nueva partícula reemplaza a la más antigua.
- Combustible y propagación: siguen como en 2.5b1. `spreadChance` 0,08 sigue pendiente del OK de Fernando. Con el seed 7, junto al buhonero en un día seco, una cerilla quema unas 18 casillas en unos 19 s.

**Pendientes conocidos:**
- Al empezar se tienen 0 monedas: para probar el fuego hay que vender antes una cosecha. Con lluvia (día 1 del seed 7) la cerilla se apaga en ~1 s.
- El fuego no suena en `src/audio`: solo existe en el campo de sonido de la sim.
- La baseline de `tick.bench.ts` es vieja (+3229 %): regrabarla. `pnpm bench:alloc` no tiene escenario con incendio.
- Siguen de 2.5b1: los árboles no se queman del todo y los iconos de cal y cerillas son provisionales.
- Siguen de 2.5a/2.3/2.2: con el seed 7 el primer otoño es seco (nodos con `?new=1&seed=6`); no hay cadáveres; el nodo no tiene sprite propio; sin colisión con muros ni combate; niebla, sal y nieve; silbar de noche sin botón.
