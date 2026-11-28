# 0005 — Grafo de componentes: nodos con puertos, señales booleanas y energía

Fecha: 2026-11-28 · Estado: aceptada

## Contexto

Trampas y automatización de la granja son el mismo sistema (GDD, «Trampas y automatización»): cada componente hace una cosa y expone una señal, y una trampa es un grafo. Tiene que ser determinista, O(nodos + cables) por tick, sin objetos en el tick, serializable, y explicar en la Crónica por qué se disparó cada cosa. La UI de colocación llega en 3.3 y la física (daño, caída, cal, sonido) en 3.2; 3.1 es solo el evaluador.

## Decisión

**Nodos.** Una tabla SoA `traps` en el World, con capacidad fija de content: `kind`, `x`/`y` (tile), `armed` (la cuerda tensa), `counter` (ticks de temporizador), `charge` (carga de batería), `out` (salida de este tick), `prevIn` (para flancos) y `cause` (id del evento que la puso a 1). Cada tipo se declara en `data/components/<id>.json` con su comportamiento y sus números (gasto, retardo, carga). Los puertos de entrada los fija el comportamiento (`COMPONENT_INPUTS` en el esquema), y los eléctricos tienen además `power`. Borrar = swap-remove con remap de los cables.

**Cables.** Arrays paralelos `from`, `to`, `toPort`. Todo nodo tiene como mucho una salida (`out`). Varios cables al mismo puerto se combinan con O. Un cable que cerraría un ciclo se rechaza al cablear (evento `trap.wire.refused`). El orden topológico (Kahn) se rehace solo cuando cambia el grafo y se guarda en un `Int16Array`. No se serializa: se deriva.

**Señales.** Son un booleano por salida y tick.
- Placa de presión y cable trampa dan un pulso de un tick al pisarse o cruzarse.
- La fotocélula da un nivel: 1 mientras está oscuro.
- Foso y cuchilla actúan en el flanco de subida de su entrada. Altavoz y aspersor de cal actúan mientras su entrada vale 1.
- Temporizador: con la entrada cableada, retrasa cada flanco de subida `delay` ticks. Sin entrada, late un pulso cada `period` ticks.
- Lógica (placas Arduino): Y y O con puertos `a` y `b`, NO con `in`. NO sin nada conectado vale 1.

**Energía como restricción.**
- Cuerda: placa, cable trampa, foso y cuchilla son mecánicos. Disparan una vez y quedan desarmados hasta que alguien los rearma (`trapRearm`).
- Batería: un nodo con carga. Los componentes eléctricos (fotocélula, temporizador, lógica, altavoz, aspersor) tiran de la batería cableada a su puerto `power`, con un gasto por tick activo o por disparo fijado en content. Sin carga, su salida es 0 y no actúan. El gasto se cobra en el orden topológico, así que el reparto entre consumidores es determinista.

**Causalidad.** Un sensor que se dispara emite `trap.sensed` con el agente como actor y guarda el id en `cause`. Cada nodo que pasa a 1 hereda la `cause` más reciente de sus entradas activas (la de id mayor: lo último que pasó). Los actuadores emiten `trap.fired` con esa causa. La Crónica remonta la cadena.

**Comandos.** `trapPlace`, `trapWire`, `trapRemove` y `trapRearm`, validados en la sim: alcance del jugador (`farm.reach`), una pieza por casilla (el cable trampa ocupa todo su tramo), sin muros, largo de cable (`traps.wireLength`) y puerto compatible. Un temporizador que recibe cable empieza a contar de cero. El coste de colocar y el verbo de encontrar placas Arduino en ruinas llegan con 3.3 y con las ruinas con botín.

**Orden en el tick.** `updateTraps` va después de mover agentes y del clima, y antes de los campos. Así los sensores leen las posiciones del tick y lo que emitan los actuadores (3.2) entra en los campos ese mismo tick.

## Ampliación 3.3a (2026-11-28, OK de Fernando)

- **Coste.** Cada componente lleva `cost` en su JSON, con materiales del banco (tablas, estacas, clavos, bisagras, chatarra); el cable trampa lo paga por casilla. `trapPlace` lo gasta de la mochila o rechaza con `cost`; `trapRemove` lo devuelve (lo que no cabe, al suelo). Los cables no cuestan. Las doce piezas, y el foco, están disponibles desde el principio; los planos llegan con las ruinas.
- **Foco** (`spotlight`, eléctrico, puerto `in`): mientras su entrada vale 1 añade una fuente al campo de luz con la causa de su `trap.fired`, y la quita al caer.
- **Luces que atraen.** `zombies-lure.ts` generaliza el señuelo de la ventana del hogar: cada tick reúne la ventana encendida y, de noche, los focos encendidos (como mucho 8). El zombie que ve una (alcance y sin muros) va a la más cercana; `zombies.lured` lleva la fuente y la causa. El fuego y los zombies ardiendo alumbran pero no atraen.
- **Prueba de día** (`trapTest`): solo de día y sobre un sensor. La cuerda da su pulso (y se desarma) y la fotocélula se da por tapada `traps.testTicks`; la cuenta vive en `counter` y la causa es el `trap.tested`, con `WHO_TEST` en el `trap.sensed`.
- **Snapshot v18**: bloque de trampas con id, tipo, casillas, armado/encendido, carga de batería y cables con su señal. Guardado v25: el foco entra en el índice 10 de `componentOrder` y la migración corre los tipos de 10 en adelante.

## Alternativas descartadas

- Permitir ciclos con un tick de retardo implícito: hace el grafo opaco de leer y abre osciladores sin coste. Los ciclos con memoria (cerrojo, alternador) serán componentes propios.
- Un nodo por puerto o señales analógicas: más expresivo, pero multiplica el estado y la UI. Con booleanos y Y/O/NO se compone todo.
- Fan-in que exija siempre una placa lógica: rompe el «las trampas simples funcionan igual» del GDD.
- Reordenar el grafo cada tick: O(n log n) por tick sin necesidad, porque el grafo solo cambia con un comando.

## Consecuencias

- Componentes nuevos = un JSON y un `case` en el evaluador. Los tests de cada componente viven junto a `traps.ts`.
- Sube `SCHEMA_VERSION`. Los guardados anteriores cargan sin componentes.
- Los efectos de los actuadores (caer al foso, daño de la cuchilla, ruido del altavoz, cal) son eventos y estado en 3.1. 3.2 los conecta con la física.
- Vigilar `evaluateTraps` contra su presupuesto (50 componentes ≤ 0,2 ms).
