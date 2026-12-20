# Barbecho — Plan de implementación

Exportado el 14 de noviembre de 2026 · Fernando Doglio

> Copia estática de la pestaña Plan del documento vivo en Claude. Las casillas se pueden marcar aquí (en el repo) o en el doc; conviene elegir uno de los dos como fuente de verdad. Cada tarea está escrita para pegarla tal cual como objetivo de una sesión de Claude Code.

Siete hitos y 47 tareas, cada una pensada para una sesión de Claude Code. El orden es el de dependencia: una tarea no empieza hasta que la anterior tiene su casilla marcada. Las estimaciones son sesiones de trabajo concentrado, no horas.

| Hito | Sesiones | Estado | Sale cuando |
| --- | --- | --- | --- |
| 0. Esqueleto | 7 | Pendiente | `pnpm check` verde; un día vacío corre headless y en navegador con el mismo hash; el esqueleto arranca en el teléfono |
| 1. Granja | 7 | Pendiente | 100 días headless sin invariantes rotas; vender o guardar el trigo se siente en el navegador |
| 2. Zombies | 8 | Pendiente | 300 agentes dentro de presupuesto en el teléfono; una horda se forma y se desvía con un petardo; la Crónica lo explica |
| 3. Trampas | 4 | Pendiente | La receta del foco señuelo funciona sin código específico; el aspersor de la granja usa los mismos componentes |
| 4. Bandidos | 5 | Pendiente | Defender la granja de cuatro bandidos con zombies llegando por el ruido es tenso y divertido en el teléfono |
| 5. Economía | 5 | Pendiente | El tablón genera razones para salir sin una misión; los invariantes económicos aguantan 100 días con tres seeds |
| 6. Colonos y Crónica | 6 | Pendiente | Tu hijo juega tres días sin explicación y cuenta lo que pasó con sus palabras |

## Antes de empezar

Preparación que haces tú, sin Claude Code, en una tarde.

- [ ] Node LTS y pnpm instalados; Android Studio con SDK y un emulador (Xcode y cuenta de desarrollador solo si el teléfono es iPhone).
- [ ] Repo vacío con el starter kit copiado entero (incluidos `.claude/` y `.gitignore`) y commit inicial `chore: starter kit`.
- [ ] `docs/gdd.md`, `docs/tecnica.md` y `docs/plan.md` presentes (vienen en el pack).
- [ ] Aseprite y Tiled instalados; un mapa de Tiled de 64×64 tiles con capas `ground`, `occlusion` y `objects` exportado a JSON para usar de ejemplo.
- [ ] Teléfono de pruebas con depuración USB activada y Chrome remoto (o Web Inspector) comprobado con cualquier web.

## Hito 0 — Esqueleto (7 sesiones)

Todo lo que el resto del proyecto da por hecho: tests, determinismo, worker, render y teléfono. Ninguna regla de juego todavía.

- [x] **0.1 Monorepo y calidad.** pnpm workspaces, `tsconfig.base.json` estricto con `noUncheckedIndexedAccess`, ESLint flat config del kit operativo, Prettier, Vitest con reporter dot, un test trivial por paquete. Hecho cuando `pnpm check` pasa en limpio y el hook `check-file` se dispara al editar un `.ts`.
- [x] **0.2 Núcleo de sim.** `World` mínimo (tick, seed, versión), `rng.ts` xoshiro128** con secuencias por sistema, `events.ts` con `cause`, `tick.ts` con orden fijo, `hashWorld`, `serialize`/`deserialize` versionados. Hecho cuando 1.000 ticks con seed 7 dan el mismo hash en dos corridas y tras guardar y cargar.
- [x] **0.3 Worker y puente.** Bucle a 10 Hz en el worker, cola de comandos tipados, snapshot en `ArrayBuffer` transferible, cliente en el hilo principal con interpolación y reloj de juego. Hecho cuando un comando enviado aparece reflejado en el siguiente snapshot y el test lo demuestra sin Phaser.
- [x] **0.4 Phaser.** Escenas Boot, Preload, World y UI; `RenderTexture` 480×270 con escalado nearest; carga del tilemap de Tiled; joystick virtual y botón contextual propios moviendo un sprite placeholder; overlay de debug (F3) con fps, ms de render, ms de tick, agentes y draw calls. Hecho cuando corre a 60 fps en navegador con el overlay visible.
- [x] **0.5 Contenido.** Paquete `content` con zod, un tipo de ejemplo (`crops`) con dos entradas, `content:check`, `content:build` a bundle congelado, importado desde `sim`. Hecho cuando un JSON mal tipado hace fallar el hook al guardarlo.
- [x] **0.6 Herramientas y smoke.** `run-days` con `--summary`, `dump-chronicle`, `bench-check` y `alloc-check`, `vitest.sim.config.ts`, smoke de Playwright que arranca el build y comprueba consola limpia y primer frame. ADR 0003 con el formato del snapshot (hecho en la 0.3). Hecho cuando `pnpm days -- --days 1 --seed 7` imprime un resumen y `pnpm smoke` pasa.
- [x] **0.7 Capacitor.** `apps/mobile` configurado, `mobile:sync` y build Android instalado en el teléfono con el overlay visible. Hecho cuando anotas la primera fila de mediciones en `docs/PERF-BUDGETS.md`.

## Hito 1 — Granja (7 sesiones)

El loop diario completo sin un solo zombie. Si esto no engancha una estación, lo demás no lo arregla.

- [x] **1.1 Calendario y clima.** Estaciones, día y noche, lluvia y viento como estado de `World`; sistema `weather` con eventos (amanece, llueve, cambia el viento). En content: duración del día, probabilidad de lluvia por estación, direcciones de viento. Comando de debug para acelerar el tiempo (`?timescale=`) y smoke que pasa un día con él (pendiente de la 0.6). Hecho cuando un año headless produce las cuatro estaciones con el clima esperado por seed.
- [x] **1.2 Terreno y cultivos.** Rejilla de tiles con humedad, sombra y drenaje tomados del mapa de Tiled; sistema `farm` con trigo, girasol, patata y tomate; crecimiento por estación, agua y sol; comandos `till`, `plant`, `water`, `harvest`. Hecho cuando cada cultivo tiene su test de ciclo completo y uno de muerte por sequía.
- [x] **1.3 Inventario y caducidad.** Inventario SoA con pilas; caducidad por tipo (el grano aguanta, el tomate no); silo y bodega como almacenes con humedad propia. Property test: nada caduca a negativo ni se duplica al mover. Hecho cuando una cosecha de verano mal guardada se pierde antes del invierno en la Crónica.
- [x] **1.4 Procesado.** Prensa manual girasol a aceite y aceite a biodiésel con tiempo de proceso; cocina básica (pan). Hecho cuando el valor por unidad sube en cada paso según content y el test lo comprueba.
- [x] **1.5 Guardado.** Interfaz única con Filesystem en Capacitor e IndexedDB en navegador; escritura atómica y copia del día anterior; guardar al amanecer y al pasar a segundo plano; cargar al arrancar. Hecho cuando guardar y cargar en el día 30 da el mismo hash y el teléfono conserva la partida tras matar la app.
- [x] **1.6 Render de la granja.** Tiles por estado del cultivo, lluvia visible, tinte de día y noche, HUD de día, estación e inventario, menú de atardecer (refugiarse o salir, salir todavía sin consecuencias), un vendedor fijo placeholder con precios constantes. Hecho cuando juegas una estación en navegador sin mirar el código.
- [x] **1.7 Jugador scripteado e invariantes.** Script `farmer` que siembra, riega, cosecha y vende; primeros invariantes (comida no negativa, inventario consistente, cada día emite amanecer); `/day100` en verde. Hecho cuando la Crónica de 100 días cuenta cosechas y pérdidas coherentes con las estaciones.

## Hito 2 — Zombies (8 sesiones)

El hito más largo y el que decide el rendimiento. Se mide en el teléfono en cada tarea a partir de la 2.3.

- [x] **2.1 Agentes y rejilla espacial.** Tabla SoA genérica de agentes (posición, velocidad, estado, memoria, tipo) con swap-remove e ids estables; `spatial-hash.ts` con consulta de vecinos por radio; benchmarks de ambos. Hecho cuando 1.000 agentes caben en presupuesto de portátil y el test de ids estables pasa.
- [x] **2.2 Campos.** Sonido como eventos con radio, decaimiento y oclusión por la capa del mapa; olor y esporas como rejillas de 4×4 tiles con advección por viento y decaimiento, doble buffer; luz nocturna desde fuentes con línea de visión. Hecho cuando los property tests (no negativos, decaen a cero, la lluvia borra el olor) y el bench pasan.
- [x] **2.3 Errantes.** Máquina de estados (deriva, investiga, persigue, sigue al rebaño), sensores a los tres campos, memoria corta, atracción al micelio. Hecho cuando una fuente de ruido agrupa N errantes en M ticks en un test y lo ves en el teléfono con 300 agentes dentro de presupuesto.
- [x] **2.4 Gritón y hordas emergentes.** Regla de rebaño; el Gritón emite un sonido grande al detectar; invariante: al menos una horda por estación. Hecho cuando el test "un gritón convierte un encuentro en horda" pasa y la Crónica registra la horda con su causa.
- [x] **2.5 Micelio.** Esporulación por casilla con subida por humedad, sombra, compost y cadáveres; nodos al saturar que emiten y atraen; cal y fuego como control; el fuego se propaga por hierba y madera. Feedback diegético: chispas, humo y ceniza del fuego; polvo de la cal; esporas al brotar un nodo. Hecho cuando el invariante de esporulación media en el primer verano con el jugador `farmer` pasa y un incendio mal puesto quema trigo en la Crónica.
- [x] **2.5c Leer el suelo.** Sombra de los árboles pintada (capa estática desde `terrain.shade`); humedad del suelo pintada en todos los tiles (humedad por tile en el snapshot); charcos como estado de la sim: se forman cuando la lluvia supera al drenaje y se secan con sol y drenaje, hacen ruido al pisarlos, aceleran la esporulación y ahogan cultivos. Feedback diegético: ondas al pisar un charco y huellas de agua que se secan detrás del jugador. Hecho cuando tras una tormenta se ven charcos donde el suelo drena peor, cruzarlos se oye en el campo de sonido y la Crónica lo explica, y las ondas y huellas aparecen con pool sin asignar por frame.
- [x] **2.6 Combate básico.** Pala, hacha, tirachinas y petardos con propiedades (ruido, alcance, empuje, tipo de daño); derribar y rematar; esquive; agarrón con toques rápidos; exposición y heridas simples; comandos `attack`, `dodge`, `throw`. Hecho cuando cada arma tiene su test de propiedades y matar con hacha es silencioso y con petardo ruidoso en el campo de sonido.
- [x] **2.6e Herramientas con verbo.** La herramienta elegida decide el verbo: la pala labra; las manos (un hueco nuevo en el selector) cosechan, plantan y riegan; el hacha tala y parte leña donde haya árboles. La sim valida el verbo según la herramienta y, si no encaja, lo rechaza con una causa que aparece en la Crónica. Romper estructuras queda para cuando existan. Hecho cuando cada verbo de granja tiene su test por herramienta y el botón contextual muestra solo lo que la herramienta en mano permite.
- [x] **2.6f Silbar como botón propio.** Silbar deja de ser el último recurso del botón contextual: si no hay nada que hacer, el botón queda apagado (`CONTEXT.none`), así que machacarlo para soltarse o recoger nunca llama a los zombies. Silbar pasa a un botón propio en el lado derecho de la pantalla, con su icono, que funciona con cualquier herramienta en la mano y también de noche. No entra en el selector de herramientas, para no alargar la rotación. La UI se irá revisando a medida que crezca el juego. Hecho cuando el botón contextual nunca silba, hay un test de `contextAction` sin objetivo que da `none`, y el botón de silbar emite el silbido con su efecto.
- [x] **2.7 Render de agentes y noche.** Agentes con pool y un solo pase de dibujo, cada uno con su sombra de silueta (`render/shadows.ts`; hoy los zombies llevan una sombra de contacto provisional, y los NPCs, al llegar, también); overlay opcional de los campos; noche con tinte y luces radiales; huella visual de la granja (ventanas, humo); efectos diegéticos de los verbos anteriores al pilar (labrar, regar, sembrar, cosechar, silbar, lluvia, sonido de un grito). Hecho cuando el overlay muestra draw calls dentro de presupuesto con 300 agentes en pantalla.
  - La huella de la granja necesita una casa real; 2.7e se parte en tres entregas:
  - **2.7e1 Casa en la sim.** ADR de estructuras construidas. Las ruinas de la casa en un solar fijo de content; verbo «levantar» (aportar leña y martillar, cada golpe emite sonido) por etapas (cimientos, paredes, tejado); al terminar, muros reales (línea de visión y sonido) con puerta y chimenea. Descansar solo junto a la puerta de una estructura con `shelter`; la ruina cuenta como refugio pobre hasta reconstruirla. Serialización con migración.
  - **2.7e2 Casa en game.** Render de ruina, obra y casa por etapas, con sombra; botón contextual de levantar; polvo y astillas en cada martillazo.
  - **2.7e2b Casa de verdad.** Rehacer la casa (la de 3×2 no sirve): muros 8×6 en los cuatro lados con interior 6×4 visible (suelo, cama, cocina dentro, mesa, barril, despensa) del kit `walls_floor`/`Interior`; fachada de 8 con puerta y ventanas; tejado grande con chimenea que tapa el interior desde fuera y se desvanece al entrar (la sim publica «dentro» en el snapshot). Ruina de la misma planta: muros con huecos, piedras caídas, tronco, hierbajos, arco sin puerta; cada etapa repara esa casa. El jugador choca con los muros terminados de los solares (no con árboles); se duerme en la cama. Esquina noroeste (x 0–7, y 0–7): reubicar silo, prensa, bodega, buhonero y la parcela del granjero scripteado, y comparar hordas con `pnpm days -- --summary`. Capturas por etapa, dentro y fuera, revisadas por subagente y enseñadas a Fernando antes de cerrar.
  - **2.7e2c Profundidad por Y.** Todo lo que se alza sobre el suelo (jugador, zombies, NPCs, árboles, lugares, muros y muebles de los solares) se ordena por la Y de su base, no por capas fijas: el jugador pasa por detrás de lo que queda más abajo en pantalla y por delante de lo que queda más arriba. Copas y tejados siguen tapando. Sin objetos por frame (profundidad = capa base + y normalizada). Capturas revisadas por subagente: detrás y delante de un árbol, de la casa, de un lugar y de un zombie.
  - **2.7e2d Sólidos.** El jugador y los zombies chocan con todo lo sólido: muros alzados, muñones de muro, rocas y tronco tirado de la ruina y del cimiento (casillas sólidas por etapa en content, generadas desde las piezas de `render.json` con un script de `packages/tools`) y troncos de árbol vivos (al talar se libera la casilla). Los arbustos no chocan. Una capa `solid` en la sim que leen el movimiento del jugador y el de los zombies. Comparar hordas con `pnpm days -- --summary` (sin pathfinding se atascan más) y explicar cada diferencia. Capturas revisadas por subagente: chocar de lado y por detrás con un muro de la ruina, una roca y un árbol.
  - **2.7e2e Roce.** Arbustos, copas y cultivos se mecen al paso del jugador, inclinados en la dirección en que se mueve, y vuelven a su sitio (pilar 4: lo pasable también responde). Solo render, desde la posición y la velocidad del snapshot; pools, sin objetos por frame.
  - **2.7e3 Huella del hogar.** Refugiado, el hogar arde: ventana encendida con `addLight` (los zombies te ven) y humo de chimenea que deja olor y viaja con el viento.
  - Refugio pobre, efectos futuros (cuando existan los sistemas del cuerpo): frío, hambre, sed, cansancio que no se recupera del todo, daño. La herida del agarrón y la exposición a esporas no sirven hoy como coste: el jugador no las nota.
- [x] **2.8 Cierre en teléfono.** `/perf` con baseline, mediciones anotadas, ajuste de resolución de campos o de presupuesto de agentes si hace falta. Hecho cuando en el teléfono una horda se forma, la desvías con un petardo y la Crónica lo explica en una frase.
- [x] **2.8b Apuntado táctil.** Feedback de Fernando en el teléfono: con el hacha (y otras armas) cuesta apuntar a un árbol; no se ve bien hacia dónde mira el jugador y el enganche con el objetivo dura muy poco. Hecho cuando el verbo apunta solo a lo más cercano en la dirección en que mira, el enganche se mantiene mientras siga a su alcance y se ve en el mundo a qué apunta.

## Hito 3 — Trampas (4 sesiones)

El grafo de componentes es un sistema de sim como cualquier otro; la UI llega al final.

- [x] **3.0 Banco de trabajo.** Decisión de Fernando: la fabricación de piezas se centraliza en un banco; las estructuras (vallas, portera, barricadas) se siguen alzando en su sitio con «levantar», gastando esas piezas. El banco es una estación más (como cocina y prensa), en un sitio fijo de content cerca de la casa hasta que 3.3 permita colocarlo; menú de recetas con dos toques (acercarse y abrir, elegir), nada de rejilla de crafteo. Recetas iniciales en content: leña → tablas y estacas, chatarra → bisagras y clavos; de aquí saldrán también los componentes de trampa de 3.1–3.3. Serrar y martillar emiten al campo de sonido (de noche atrae), con su efecto en el sitio (serrín, chispas). Recetas nuevas se desbloquean como verbos (un plano encontrado en una ruina), nunca con números. Chip de coste (`ui/cost-chip`): icono del material + tienes/necesitas (🪵 3/6), en rojo si falta; es la única forma de mostrar costes en todo el juego. Las recetas del banco y de las demás estaciones lo usan en vez del texto, con la fila apagada si no alcanza, y la etiqueta del botón al levantar la casa lleva lo que falta para la etapa («Levantar · 🪵 2/6»). Hecho cuando en el teléfono haces tablas en el banco, se oye en el campo de sonido, la Crónica lo cuenta en una frase y ves en el menú y en el botón de la casa cuánto te falta.
- [x] **3.1 Grafo de componentes.** Nodos con puertos de entrada y salida, pulsos booleanos, evaluación en orden topológico por tick, energía (cuerda y batería) como restricción; componentes: placa de presión, cable trampa, fotocélula, temporizador, foso, cuchilla, altavoz, aspersor de cal. Hecho cuando cada componente tiene su test y hay un test de cadena de tres nodos con retardo.
- [x] **3.2 Física mínima.** Daño por tipo, empuje, caída al foso, la cal baja la esporulación de la casilla, el altavoz emite al campo de sonido; cadáveres que se apilan, bloquean y suben esporas si no se limpian. Hecho cuando el test "zona de matanza sin limpiar se vuelve nodo en dos estaciones" pasa.
- [ ] **3.3 UI de colocación y cableado.** Rejilla de colocación, conexión por toque, señales visibles al activarse, modo de prueba de día que dispara la trampa a mano. Iconografía placeholder con siluetas distintas. Al colocar, la pieza se ve como fantasma en el suelo con el chip de coste de 3.0 encima (al arrastrar un tramo, el total); el chip solo aparece mientras se coloca. Hecho cuando montas la receta del foco señuelo en el teléfono en menos de un minuto.
- Sistema de UI por componentes (ADR 0006). Feedback de Fernando: textos e iconos solapados, cajas sueltas sin criterio único; añadir efectos así sería inmanejable. Va antes de 3.3b, en cinco entregas:
  - [x] **3.3u1 Tema, fuente y layout.** `ui/kit/theme.ts` (paleta con nombre, espaciados, dos tamaños de texto, tabla única de capas, tabla de efectos); fuente pixel bitmap con `RetroFont`/`BitmapText` (de los packs de Fernando si hay una válida; si no, hoja 5×7 con acentos y ñ generada por un script de `packages/tools`); `ui/kit/layout.ts` puro (fila/columna, relleno, hueco, anchos fijo/mínimo/resto, salto de línea y «…», dos pasadas, píxeles enteros, bandera sucia). Hecho cuando los tests del layout comprueban que los hermanos no se pisan, que todo cabe en su padre y que las coordenadas son enteras, y un texto de prueba con la fuente se ve nítido en el navegador.
  - [x] **3.3u2 Kit, zonas y toques.** Primitivas (`Panel` 9-slice oscuro y papel, `Label`, `Icon`, `IconLabel`) y componentes (`Chip`, `Button`, `Slot`, `Card`, `ListRow`, `Strip`, `Toast`) en pools, con los estados normal, pulsado, apagado, elegido y falta del tema; gestor de zonas con márgenes seguros; enrutador de toques único (modal > panel > modo montar > joystick); galería `?ui=gallery`. Hecho cuando la galería muestra cada componente en cada estado con textos largos reales, un subagente revisa las capturas sin encontrar solapes y el test de zonas pasa.
  - [ ] **3.3u3 Migrar el modo montar.** Ficha, chip de coste y franja con el kit. El chip muestra solo lo que hace falta (en rojo si no alcanza) y la ficha no repite el coste. El modo montar deja de repartir toques por su cuenta. Hecho cuando la ficha de «Placa de presión» y la de la pieza de nombre más largo se ven sin solapes en una captura revisada, y los tests de `build-mode` siguen en verde.
  - [ ] **3.3u4 Migrar el resto.** HUD, mochila, menús de estaciones (banco, cocina, prensa), botones (contextual, silbar, montar, arma) y feed con el kit; `content:check` mide los textos con las métricas de la fuente. Hecho cuando no queda en `ui/` ningún `add.text`, `add.rectangle`, color, profundidad ni X/Y absoluta fuera del kit, y las capturas de cada pantalla pasan la revisión del subagente.
  - [ ] **3.3u5 Efectos y teléfono.** Catálogo de efectos del tema (aparecer, pulso, temblor si no alcanza, fundido) con tweens de un pool; `bench:alloc` sin objetos por frame en la UI. Hecho cuando en el teléfono (APK) abres el banco, la mochila y el modo montar sin nada solapado ni borroso, y montas la receta del foco señuelo en menos de un minuto (cierra también 3.3).
- [ ] **3.3b Vallas y barricadas.** Feedback de Fernando: sin muros es imposible tener una granja. El jugador coloca tramos de valla de leña o barricada con la rejilla de 3.3 y los alza con el verbo «levantar» de los solares (tablas, estacas y clavos del banco de 3.0, y martillazos con sonido, por etapas; la portera gasta además bisagras). Un tramo terminado choca con jugador y zombies, corta la línea de visión y deja pasar el sonido. Pieza propia de portera o puerta, que se coloca como un tramo más de la valla: el botón contextual la abre y la cierra (con chirrido, al campo de sonido); cerrada choca como la valla y los zombies no la abren; abierta deja pasar a todos, también a ellos, y el snapshot publica su estado para dibujarla abierta o cerrada. Una horda que empuja lo daña (marcas, astillas en el mundo) hasta tumbarlo; se repara con el mismo verbo. Coste pendiente en el sitio: lo aportado se apila junto al tramo (un montón de tablas que crece) y la huella marcada con cuerda y estacas se completa por etapas; el botón lleva el chip de lo que falta. Datos de cada tipo en content; serialización con migración. Hecho cuando en el teléfono cercas una parcela con una portera, entras y sales por ella abriéndola y cerrándola, una horda se atasca contra la valla, rompe un tramo y la Crónica lo explica en una frase.
- [ ] **3.4 Doble uso y recetas.** Aspersor de agua con temporizador para cultivos usando los mismos componentes; script `trapper` para `/day100`; las tres recetas del GDD verificadas sin código específico. Hecho cuando la receta del foco señuelo desvía una horda en `/day100` y la Crónica lo atribuye a la trampa.

## Hito 4 — Bandidos (5 sesiones)

Humanos pocos y listos. Reutiliza agentes, campos, combate y trampas; lo nuevo es moral, elección y consecuencia.

- [ ] **4.1 Agentes humanos y moral.** Máquina de estados con moral (bajas, heridas, disparo al aire, reputación del jugador, zombies cerca, líder caído), cobertura básica tras objetos, huida y rendición. Hecho cuando los tests de moral pasan y un grupo de cuatro huye al perder a dos.
- [ ] **4.2 Fama y asalto.** Campo de fama alimentado por riqueza visible y ventas grandes; explorador bandido que observa y se va; asalto nocturno N días después con evento con causa. Hecho cuando `/day100` con el jugador `farmer` rico produce al menos un asalto y uno pobre ninguno.
- [ ] **4.3 Caído humano y consecuencias.** Menú de elección (dejar, atar, robar, reclutar, rematar); los muertos giran en uno o dos días; reputación mínima con una facción placeholder y testigos. Hecho cuando el test "diez bandidos muertos a tiros producen una horda y un nodo" pasa.
- [ ] **4.4 Heridas y caída del jugador.** Heridas por zona (pierna cojea, brazo baja puntería) para jugador y humanos; curación con descanso y medicina; si el jugador cae, despierta rescatado con una consecuencia simple (deuda o pérdida de inventario). Hecho cuando caer no reinicia nada y la Crónica cuenta quién te rescató.
- [ ] **4.5 Render, audio y prueba real.** Sprites y animaciones placeholder de humanos, sonidos de combate por la capa de audio, UI del menú de elección. Hecho cuando defiendes la granja de cuatro bandidos de noche en el teléfono con zombies llegando por el ruido, y tú y tu hijo lo calificáis de tenso y divertido.

## Hito 5 — Economía (5 sesiones)

La Guardia y los Chatarreros como agregados simulados; el vendedor placeholder del hito 1 desaparece.

- [ ] **5.1 Facciones como agregados.** Guardia y Chatarreros con stock, consumo, producción, población y moral; tick diario; territorio como lista de zonas. Invariantes: ninguna colapsa antes del día 30 sin evento causal; la población sigue a la comida. Hecho cuando `/day100` sin jugador muestra facciones estables y con jugador `farmer` muestra crecimiento de quien compra.
- [ ] **5.2 Precios y vales.** Precio por relación stock y necesidad, compra y venta en vales, inflación básica al inundar. Property tests: precios positivos, el stock se conserva al comerciar, vender baja el precio. Hecho cuando el jugador `trader` no encuentra un bucle de dinero infinito en 100 días con tres seeds.
- [ ] **5.3 Tablón y contrato.** Demandas generadas del stock que desaparecen al cubrirse; un contrato de suministro semanal con cumplimiento, fallo y reputación. Hecho cuando el tablón cambia solo entre semanas y fallar un contrato tiene un evento con causa.
- [ ] **5.4 Modos de trato.** Economato de la Guardia con precios fijos y racionamiento; feria itinerante de los Chatarreros con ubicación semanal, regateo como minijuego corto y una subasta simple de objeto raro. Hecho cuando los dos modos se juegan distinto en el teléfono y la habilidad de Comercio cambia el margen del regateo.
- [ ] **5.5 Logística y UI de comercio.** Carretilla con peso y volumen; UI de dos bandejas con barra de equilibrio y venta rápida; capa de demanda en el mapa según habilidad. Hecho cuando el tablón genera razones para salir sin una sola misión y `/day100` con tres seeds pasa con los invariantes económicos.

## Hito 6 — Colonos y Crónica (6 sesiones)

Lo que convierte la slice en algo que se puede enseñar a un jugador de 14 años sin explicarle nada.

- [ ] **6.1 Colonos.** Dos colonos con oficio, necesidades y opinión; trabajo autónomo en la granja; exposición y heridas; pérdida permanente con avisos y modo suave en opciones. Hecho cuando un colono mordido abre una cuenta atrás de cuatro días visible y la Crónica cuenta el desenlace.
- [ ] **6.2 El perro.** Acercamiento con cono de percepción y ciclos de distracción, ofrenda, minijuego de vínculo con latido y patrón doble; oficio: olfatea esporas y avisa de hordas. Hecho cuando domarlo cuesta entre dos y cuatro intentos a un jugador nuevo y el aviso de horda llega antes que la horda.
- [ ] **6.3 Crónica completa.** Plantillas para todos los tipos de evento, cadenas causales de hasta tres saltos, resumen al amanecer, libro por estaciones en casa. Hecho cuando el golden de un seed conocido se lee como una historia y cada entrada importante tiene su "porque".
- [ ] **6.4 Un misterio.** Los móviles de los vecinos: encontrar teléfonos, leer fotos y mensajes de 2010, reconocer al vecino errante y darle descanso, su casa queda para el jugador. Hecho cuando se descubre sin marcador y cambia algo (la casa) al resolverse.
- [ ] **6.5 Rosa de los vientos.** Indicador de puntos cardinales en el HUD que marca hacia dónde sopla el viento (`windDir` del snapshot), para leer hacia dónde viajan el olor, las esporas y el humo. Hecho cuando, con el overlay de olor abierto, la cola del olor sale hacia donde marca la rosa y la marca gira cuando cambia el viento.
- [ ] **6.6 Pulido y entrega.** Controles afinados en teléfono, onboarding sin texto (el primer día enseña jugando), audio básico, icono, build de TestFlight o APK firmado. Hecho cuando tu hijo juega tres días sin explicación y te cuenta lo que pasó con sus palabras.

## Cómo seguir el plan

Una tarea es una sesión de Claude Code. Si no cabe, se parte en dos; nunca se mezclan dos tareas en una sesión.

**Cada sesión.**

1. `/clear` y `/fase X.Y`: lee `docs/HANDOFF.md`, la línea de la tarea y las reglas, propone el plan en 10 líneas y espera el OK.
2. Revisar el plan propuesto antes de que toque código; corregir ahí es barato.
3. Al terminar: `/fase cerrar` (check, test:sim si tocó la sim, commit, casilla y `HANDOFF.md`), `/retro` si hubo correcciones, y `/clear`.
4. Si apareció una decisión de arquitectura, pedir el ADR antes de implementarla.

**Cada semana (desde la 0.7).** Build en el teléfono, veinte minutos de juego real, una fila nueva en `docs/PERF-BUDGETS.md` si cambió algo. Lo que se sienta mal en la mano se anota como tarea nueva en el hito en curso, no se arregla sobre la marcha.

**Cada hito cerrado.** `/day100` con tres seeds, `/perf` con baseline nuevo, estado del hito a Hecho en la tabla de arriba, una partida tuya de principio a fin de lo que existe, y revisar `.claude/rules/learned.md` para sacar lo que ya cubre un hook o un lint.

**Señales de alarma.** Una tarea que necesita tres sesiones es dos tareas mal cortadas o un diseño que no está claro: volver al GDD antes de seguir. Una Crónica que no explica algo es un bug aunque los tests estén en verde. Un presupuesto que empeora un 20 % entre hitos se arregla antes de la siguiente tarea.

## Después de la slice

La decisión de escalar se toma con datos de juego real, no con el plan en la mano.

Qué se mira: cuántos días de juego acumula tu hijo en dos semanas sin que se lo pidas; qué cuenta de su partida (si habla de lo que hizo y de lo que pasó en el mundo, la Crónica y los sistemas funcionan; si habla de controles, hay que pulir); qué estilo de juego emerge sin que nadie se lo sugiera; y qué sistema ignora por completo.

Si la respuesta es buena, el siguiente bloque es la Comuna, el tren con la regla de las tres llaves y una segunda región, en ese orden. Si es tibia, se ajusta el núcleo (loop, zombies, trampas) antes de añadir nada, porque ningún tamaño de mapa arregla un núcleo que no engancha.
