# Barbecho — Especificación técnica

Exportado el 14 de noviembre de 2026 · Fernando Doglio

> Copia estática de la pestaña Técnica del documento vivo en Claude. Claude Code la consulta por secciones (Grep), nunca entera.

TypeScript con Phaser y Capacitor, simulación pura en un Web Worker, contenido en datos y un flujo de trabajo pensado para que Claude Code construya el proyecto con pocos tokens y sin repetir errores.

## Decisión de stack

TypeScript en todo el proyecto, Phaser para render e input, Capacitor para iOS y Android, pnpm workspaces como monorepo. Es el stack donde Fernando es fluido y donde Claude Code rinde mejor; un juego de este tamaño muere por alcance, no por frame rate.

| Capa | Elección | Por qué |
| --- | --- | --- |
| Lenguaje | TypeScript estricto | Fluidez del equipo, mejor terreno de Claude Code, tipos como documentación |
| Render e input | Phaser | Tilemaps de Tiled, cámara, atlas, input táctil y tweens resueltos; la sim no lo conoce |
| Simulación | Paquete TS puro en un Web Worker | JIT de V8 y JavaScriptCore con typed arrays; testeable con Vitest en milisegundos |
| Móvil | Capacitor | Un build para iOS y Android; plugins de Filesystem, Preferences y App |
| Build y tests | Vite, Vitest, fast-check, Playwright (smoke) | Iteración rápida, benchmarks integrados, smoke del build real |
| Contenido | JSON validado con zod, compilado a bundle tipado | El balance no toca código; Claude Code edita tablas con seguridad |
| Arte y mapas | Aseprite y Tiled | Exportan a texto y JSON; el hijo puede contribuir arte sin tocar código |

**Descartado y por qué.** Godot: mejor techo de render y batería, pero GDScript es diez a cincuenta veces más lento que JS con JIT para la sim y obligaría a C# o Rust; el equipo no gana nada con el cambio. Unity: editor-céntrico, escenas en YAML que Claude Code maneja mal, licencia incierta. Bevy: la mejor arquitectura para un mundo sistémico, pero publicar en móvil sigue siendo cuesta arriba. PixiJS a pelo: más control, semanas perdidas en lo que Phaser ya trae.

**Lo que sí cuesta y se acepta.** Batería algo peor que nativo (mitigado con render a baja resolución y tope de frames), revisión de Apple a apps en WebView (sin problema para un juego real), y una capa de audio propia para las diferencias entre WKWebView y Chromium.

## Arquitectura

![Arquitectura: la simulación vive en un worker y no conoce a Phaser](img/arquitectura.png)

El input se convierte en comandos tipados que viajan al worker; la sim los aplica al inicio del tick y devuelve un snapshot en un `ArrayBuffer` transferible que el render interpola a 60 fps. Los tests y las herramientas importan la sim directamente, sin worker ni Phaser, y por eso corren en milisegundos.

## Estructura del repo

Un monorepo pnpm con cuatro paquetes y una frontera dura: `sim` no importa nada de `game`, y `game` no contiene reglas de juego.

```
barbecho/
  CLAUDE.md                     guía corta para Claude Code (<200 líneas)
  .claude/
    settings.json               permisos y hooks
    rules/                      reglas por carpeta (se cargan por path)
    skills/                     /retro, /day100, /perf, /newsystem
  packages/
    sim/                        simulación pura, sin DOM ni Phaser
      src/core/                 rng, tick, eventos, spatial-hash, serialización
      src/world/                World (estado), regiones, freeze/thaw
      src/systems/              un archivo por sistema: fields, zombies, mycelium, farm, traps, humans, factions, economy, weather
      src/chronicle/            eventos con causa a texto
      src/index.ts              API pública: createWorld, tick, applyCommand, snapshot
    game/                       Phaser + puente con el worker
      src/scenes/               Boot, Preload, World, UI
      src/render/               tilemap, agentes (pools), campos, noche/luces
      src/input/                joystick virtual, botón contextual, gestos
      src/bridge/               worker, snapshots, comandos
      src/ui/                   HUD, inventario, comercio, trampas, Crónica
      public/                   atlas, mapas exportados, audio
    content/                    datos del juego
      data/<tipo>/*.json        cultivos, rasgos, componentes, armas, zombies, facciones, textos
      schemas/*.ts              zod, uno por tipo
      build.ts                  genera el bundle tipado
    tools/                      scripts headless
      run-days.ts               N días con seed y jugador scripteado
      dump-chronicle.ts         Crónica resumida
      balance-report.ts         precios, stocks, hordas por día en CSV
      hooks/                    scripts que usan los hooks de Claude Code
  apps/mobile/                  configuración de Capacitor
  tests/
    sim/                        simulación larga e invariantes
    smoke/                      Playwright: el build arranca y dibuja
  docs/
    gdd.md                      diseño exportado
    tecnica.md                  este documento
    plan.md                     plan de implementación con casillas
    adr/                        decisiones de arquitectura, una página cada una
    PERF-BUDGETS.md             presupuestos de rendimiento
    LEARNINGS.md                archivo de aprendizajes (el resumen vivo está en .claude/rules/learned.md)
```

Reglas de tamaño: un sistema por archivo y ningún archivo por encima de 300 líneas. No es estética: archivos pequeños son lecturas baratas para Claude Code y diffs legibles para Fernando.

## Patrones de diseño y convenciones

Pocos patrones, todos orientados a datos y a determinismo. Nada de frameworks de inyección, ECS externos ni jerarquías de herencia para entidades.

| Patrón | Dónde | Regla concreta |
| --- | --- | --- |
| Tick fijo desacoplado | sim/core/tick.ts, game/bridge | Sim a 10 Hz en el worker; render a 60 fps interpola; la escala de tiempo del juego es un parámetro |
| Sistemas como funciones puras | sim/systems | `updateX(world, ctx)` muta el estado in place y emite eventos; orden fijo en tick.ts |
| Struct of arrays | sim/world | Agentes en `Float32Array` e `Int32Array` por campo, borrado por swap-remove; nunca un objeto por zombie |
| Doble buffer | campos de olor, esporas, luz | Leer de A, escribir en B, intercambiar; cero asignaciones en el tick |
| RNG con semilla por sistema | sim/core/rng.ts | xoshiro128**; una secuencia por sistema para que añadir uno no altere los demás |
| Eventos con causa | sim/core/events.ts | `{type, tick, actors, cause}`; `cause` apunta al evento que lo provocó; la Crónica y los tests leen esto |
| Comandos | bridge → sim | El input se convierte en comandos tipados (`plant`, `attack`, `placeComponent`); la sim los aplica al inicio del tick; permite replays |
| Máquinas de estado pequeñas | zombies, humanos, animales | Enum + tabla de transiciones; sin behaviour trees |
| Rejilla espacial | sim/core/spatial-hash.ts | Toda consulta de vecinos pasa por aquí; nada O(n²) |
| Contenido inmutable vs estado mutable | content, sim/world | `content` se congela al cargar; el estado se serializa con versión y migraciones |
| Pools | game/render | Sprites y partículas reutilizados; nunca create/destroy por frame |
| Snapshot y delta | bridge | `ArrayBuffer` transferible por tick; nunca objetos JSON por frame |
| Grafo de componentes | sim/systems/traps.ts | Nodos con puertos, evaluación topológica por tick, pulsos booleanos; el mismo evaluador para trampas y automatización |
| Uniones discriminadas | todo | `type Result = {ok: true, ...} \| {ok: false, reason}`; sin excepciones para control de flujo |

**Convenciones.** TypeScript estricto con `noUncheckedIndexedAccess`. ESLint con reglas que prohíben `Math.random`, `Date`, `setTimeout` y cualquier import de `phaser` o del DOM dentro de `packages/sim` (`no-restricted-imports`, `no-restricted-globals`, `no-restricted-properties`). Identificadores en inglés, textos de juego en `content/text`, comentarios solo donde el porqué no es obvio. Commits pequeños con Conventional Commits.

**Presupuesto de agentes como decisión de diseño.** 300 agentes simultáneos en la región activa en la primera versión; subir solo con medición en el teléfono real. El número vive en content, no en código.

## Testing

Seis capas, todas ejecutables desde la terminal con salida compacta, porque son el bucle con el que Claude Code trabaja solo. Todo sistema nace con sus tests antes de tener sprite.

| Capa | Herramienta | Qué protege | Cuándo corre |
| --- | --- | --- | --- |
| Unitario por sistema | Vitest | Cada regla de cada sistema, con estado mínimo construido con builders | En cada cambio (`pnpm test`) |
| Determinismo | Vitest + hash de estado | Mismo seed y mismos comandos a 1.000 ticks dan el mismo hash; añadir un sistema no altera a los demás | En cada cambio de sim |
| Simulación larga | Vitest, `tests/sim` | 100 días con jugador scripteado y una lista de invariantes del mundo | Antes de cada commit que toque sim (`pnpm test:sim`) |
| Propiedades | fast-check | Economía (precios positivos, stock se conserva), campos (no negativos, decaen), serialización (ida y vuelta idéntica) | Con los unitarios |
| Golden de la Crónica | Snapshots de texto | Que un seed conocido produzca la misma historia; cambia solo con intención explicada en el commit | Con los unitarios |
| Smoke del build | Playwright en Chromium headless | El juego arranca, no hay errores de consola, dibuja el primer frame, un día completo pasa | En CI y antes de cada build móvil |

**Invariantes de la simulación larga (lista inicial).** Las hordas se forman al menos una vez por estación. Ninguna facción colapsa antes del día 30 sin un evento causal en la Crónica. Los vales totales del mundo no crecen más de un porcentaje por estación sin producción que lo explique. La esporulación media del mapa no supera un umbral en el primer verano. Ningún agente queda en un estado durante más de un día sin transición. El guardado en el día 100 se carga y produce el mismo hash.

**Reglas.** Un test rojo nunca se arregla cambiando el test salvo que el test estuviera mal, y entonces se explica cuál era el error. Sin asserts de tiempo en tests unitarios (eso va a los benchmarks). Los fixtures grandes están prohibidos; los builders componen el estado mínimo. Reporter `dot` siempre; ante un fallo se lee solo el fallo.

## Rendimiento

Los presupuestos se escriben antes que el código y se comprueban con benchmarks que fallan, no con sensaciones. El objetivo es un móvil Android de gama media de 2022 a 60 fps. La tabla completa y las mediciones viven en `docs/PERF-BUDGETS.md`.

| Métrica | Presupuesto | Cómo se mide |
| --- | --- | --- |
| Tick de sim (300 agentes, campos 64×64) | ≤ 4 ms en el portátil, ≤ 10 ms en el teléfono | `pnpm bench` con assert; overlay de debug en el teléfono |
| Frame de render | ≤ 8 ms en el teléfono | Overlay de debug: ms de render, draw calls |
| Draw calls por frame | ≤ 40 | Overlay; un atlas por capa |
| Asignaciones por tick | 0 bytes de heap sostenido | Bench con `--expose-gc`: heap antes y después de 1.000 ticks, delta ≈ 0 |
| Memoria total | ≤ 200 MB en el teléfono | Chrome remoto / Web Inspector |
| Arranque hasta jugar | ≤ 3 s en el teléfono | Smoke de Playwright mide `performance.now()` al primer frame |
| Tamaño del paquete | ≤ 60 MB | CI al construir |
| Batería | Tope de 60 fps, 30 en menús; pausa total en segundo plano | Revisión manual mensual con el teléfono |

**Las tres decisiones que más pesan.** Renderizar a 480×270 en una textura y escalar con filtro nearest, que divide el fill rate por diez o veinte. Cero asignaciones en bucles de tick y de frame, con pools y typed arrays, porque los picos del recolector de basura son el tartamudeo típico del WebView. Y la sim en un worker, para que un tick largo nunca congele el render.

**Cómo se testea.** Cada sistema caliente tiene un `*.bench.ts` con su presupuesto como assert; el bench corre en `pnpm check` con un factor de tolerancia para evitar falsos rojos por ruido del portátil. Una vez por hito se mide en el teléfono real y se anota con fecha y commit; si una métrica empeora más de un 20 % entre hitos, es un bug prioritario.

## Contenido y arte

Todo lo que es balance o texto vive en datos, y todo lo que es arte entra por herramientas que exportan a texto.

**Datos.** Un JSON por entidad en `content/data/<tipo>/`, un esquema zod por tipo en `content/schemas/`, y `pnpm content:build` que valida y genera un bundle tipado que la sim importa congelado. Ids en kebab-case que nunca se renombran, solo se deprecan. Los textos visibles en español van en `content/text/*.json` por clave; ningún string de juego en código. Un cambio de balance es una PR que no toca TypeScript.

**Mapas.** Tiled, con capas de suelo, oclusión, objetos y regiones; exporta JSON que Phaser carga directo. Las propiedades de tile (humedad, sombra, drenaje) alimentan la capa de esporulación inicial.

**Sprites.** Aseprite con exportación por línea de comandos a spritesheets con JSON; un script empaqueta un atlas por capa (suelo, agentes, objetos, UI). Tiles de 16×16, personajes de 16×24, resolución base de 480×270 con escalado entero. Al principio todo el arte son placeholders de colores planos generados por script, con siluetas distintas por tipo.

**Audio.** Una capa propia pequeña sobre WebAudio (desbloqueo con el primer toque, pools de fuentes, ducking de música) para absorber las diferencias entre WKWebView y Chromium. Formatos: OGG con fallback a M4A.

## Móvil con Capacitor

El mismo build de Vite se sirve en navegador para jugar en el portátil y se empaqueta con Capacitor para el teléfono. Se prueba en el teléfono real desde el segundo hito, cada semana.

- **Build.** `pnpm build` genera `dist/`; `pnpm mobile:sync` lo copia al proyecto nativo; `pnpm mobile:android` y `pnpm mobile:ios` abren Android Studio o Xcode. iOS necesita un Mac y la cuenta de desarrollador de Apple; TestFlight para instalárselo al chico. Android se instala directo por USB.
- **Guardado.** El binario versionado de `serialize` (ADR 0002), que escribe el hilo principal: Filesystem de Capacitor con escritura atómica (escribir a temporal, renombrar) y copia del día anterior (`save.prev.bin`, rota en el guardado del amanecer). Nunca `localStorage`. En navegador, IndexedDB con la misma interfaz (`game/src/platform/save-store.ts`).
- **Ciclo de vida.** Plugin App: al pasar a segundo plano se guarda y se pausa la sim y el render; al volver, se reanuda sin saltos. Botón atrás de Android mapeado a pausa.
- **Pantalla.** Horizontal forzado, áreas seguras respetadas, escalado entero de 480×270 con letterbox si hace falta.
- **Input.** Joystick virtual propio con zona muerta y botón contextual grande; swipe para esquivar, toque rápido para el agarrón y el minijuego de vínculo, pellizco para el mapa.
- **Tiendas.** Para uso familiar basta TestFlight y la instalación directa en Android; publicar en tiendas es una decisión posterior.

## Flujo con Claude Code

El objetivo es que Claude Code trabaje en bucle solo (cambiar, probar, leer la Crónica, ajustar) gastando pocos tokens y sin repetir errores.

| Pieza | Archivo | Para qué |
| --- | --- | --- |
| Guía raíz | `CLAUDE.md` | Menos de 200 líneas: pilares, mapa del repo, comandos, definición de hecho, reglas de contexto, bucle de aprendizaje |
| Reglas por carpeta | `.claude/rules/sim.md`, `game.md`, `content.md`, `testing.md` | Con `paths:` en el frontmatter se cargan solo al tocar esos archivos |
| Reglas aprendidas | `.claude/rules/learned.md` | Siempre cargado, máximo 40 líneas: una regla imperativa por corrección de Fernando |
| Archivo de aprendizajes | `docs/LEARNINGS.md` | Histórico con fecha y contexto; se lee bajo demanda |
| Permisos | `.claude/settings.json` | Deny de lectura a `node_modules`, `dist`, PNG, aseprite y lockfiles; allow a `pnpm` y `git` de solo lectura |
| Hooks | `packages/tools/hooks/guard-paths.mjs`, `check-file.mjs` | PreToolUse bloquea escrituras en generados; PostToolUse pasa ESLint y typecheck al archivo editado y devuelve solo los errores |
| Skills | `.claude/skills/retro`, `day100`, `perf`, `newsystem` | `/retro` registra feedback; `/day100` corre la sim larga y resume la Crónica; `/perf` compara benchmarks; `/newsystem` crea un sistema con test y bench |
| ADR | `docs/adr/` | Una página por decisión de arquitectura |

**Eficiencia de tokens, en práctica.** Archivos de menos de 300 líneas y lecturas por rango con Grep y Glob, nunca `cat` de archivos enteros. Salidas compactas: `vitest --reporter=dot`, scripts de `tools/` que imprimen resúmenes. Lecturas amplias delegadas a un subagente que devuelve solo la conclusión. `/clear` al cambiar de tema y `/compact focus on <tema>` antes de compactar. Plan corto y confirmación antes de tocar más de dos archivos. Los imports `@archivo` en CLAUDE.md se cargan siempre, así que no se usan para documentos largos.

**Bucle de aprendizaje recurrente.** Cada corrección de Fernando se convierte en una regla de una línea, imperativa, mediante `/retro` al cerrar la tarea. Las específicas de una carpeta van a su rule file; las generales a `learned.md`; la historia larga a `docs/LEARNINGS.md`. Una corrección repetida se marca como reincidente y obliga a proponer un hook, un test o una regla de ESLint que la haga imposible.

**Definición de hecho.** `pnpm check` en verde; tests del sistema tocado; si toca la sim, `pnpm test:sim` en verde y la Crónica explica el cambio; commit pequeño con Conventional Commits; `/retro` si hubo feedback.

## Hitos de la vertical slice

Cada hito nace headless, se prueba, y solo entonces se dibuja. El desglose en tareas de una sesión está en `docs/plan.md`.

| Hito | Qué entra | Criterio de salida |
| --- | --- | --- |
| 0. Esqueleto | Monorepo, CLAUDE.md y reglas, sim con tick, RNG, eventos, serialización, bridge con worker, Phaser dibujando un tilemap de Tiled, smoke de Playwright | `pnpm check` verde; un día vacío corre headless y en navegador con el mismo hash de estado |
| 1. Granja | Calendario y estaciones, lluvia y viento, cuatro cultivos, caducidad, prensa de aceite, inventario, guardado | 100 días headless sin invariantes rotas; decidir vender o guardar el trigo se siente en el navegador |
| 2. Zombies | Campos de sonido, olor y luz; Errantes y Gritón como agentes SoA; rejilla espacial; esporulación, nodos, cal y fuego; combate básico | 300 agentes dentro de presupuesto en el teléfono; una horda se forma y se desvía con un petardo; la Crónica lo explica |
| 3. Trampas | Grafo de componentes, UI de colocación y cableado, modo de prueba de día | La receta del foco señuelo funciona sin código específico; el aspersor de la granja usa los mismos componentes |
| 4. Bandidos | Humanos con moral, cobertura, rendición y elección, explorador y asalto nocturno, los muertos giran, heridas | Defender la granja de cuatro bandidos con zombies llegando por el ruido es tenso y divertido en el teléfono |
| 5. Economía | Guardia y Chatarreros simulados, precios por stock, vales, tablón, un contrato, feria itinerante, carretilla | El tablón genera razones para salir sin una misión; los invariantes económicos aguantan 100 días |
| 6. Colonos y Crónica | Dos colonos, el perro domable con el minijuego, Crónica completa con causas, un misterio | Un jugador nuevo juega tres días sin explicación y cuenta lo que pasó con sus palabras |

## Arranque: el primer prompt para Claude Code

Ver `docs/PRIMER-PROMPT.md`. A partir de ahí, cada sesión empieza con `/clear`, una tarea del plan como objetivo, y termina con `/retro`. Las decisiones de arquitectura que surjan se escriben como ADR antes de implementarlas.
