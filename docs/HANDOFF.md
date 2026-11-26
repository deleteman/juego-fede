# Handoff entre sesiones

Lo reescribe `/fase cerrar` al terminar cada tarea; lo lee `/fase X.Y` al empezar. Máximo 30 líneas.

**Hecho:** 2.7e3 Huella del hogar (2db755e). `systems/hearth.ts`: de noche, con el jugador dentro de la casa en pie, prende el hogar: luz en `window` (4,9) y olor en `chimney` (2,2), que el viento arrastra. Al salir quedan brasas 2 h (`hearth.embersHours`); se apaga antes si amanece. `zombies-hearth.ts`: el errante que ve la ventana (14 tiles, sin muros) acude y queda con memC = el hogar. Render en `render/fx/hearth-fx.ts`. Guardado v22, snapshot v15.

**Siguiente:** 2.8 Cierre en teléfono (línea del plan): `/perf` con baseline nueva (la vieja da avisos falsos) y medir en el APK que una horda se forma y la noche aguanta.

**Decisiones vigentes:**
- La 2.7 quedó cerrada con la 2.7e3 (no había 2.7f); el refugio pobre con coste espera a los sistemas del cuerpo.
- El hogar no gasta leña (decidido por Fernando en 2.7e3); prende solo al entrar, no al dormir fuera.
- `windDir` es de dónde sopla, en la sim y en el render: `WIND_X` (particles.ts) y la lluvia ya siguen ese convenio.
- La posición de la sim es el punto de los pies. El render dibuja el jugador en (x·16, y·16 − 8) y los zombies con origen arriba a la izquierda en (x·16 − 8, y·16 − 16). Sombra y orden por Y van en y·16.
- Lo sólido: `TreeLayers.solid` (1 todos, 2 solo zombies = puerta) más `TreeLayers.box` (huella en 1/16), consultado con `solidAtSub`. Huellas generadas con `pnpm sites:solids`; nunca a mano.
- El jugador barre su paso píxel a píxel; los zombies, como un punto, en `collide()` (ahora en zombies-collide.ts).
- `test:sim` corre los seeds 7, 1 y 5. `bench:alloc`: lejos ≤ 250 B/hora, al alcance ≤ 384 B por evento.
- Todo lo que se alza toma `ySort`/`ySortFrame` de `render/depth.ts`. Etapas de la casa en `render.json` `sites.house`.
- Capturas: inyectar un guardado en IndexedDB (`barbecho`/`saves`/`current`) y que un subagente las revise. Boca de la chimenea en (39, 36) px de la casa; brillo de la ventana en `GLOW_DX/DY`.

**Pendientes conocidos:**
- El charco de luz del shader de noche bajo la ventana es tan ancho como la casa y tiene el borde en escalones (también con el fuego; es del shader o de la luz por celdas).
- La casa está en la esquina (0,0): desde el porche, la cámara corta el tejado y el humo; se ve desde el lado o desde el norte.
- El humo del hogar se pierde contra el borde del mapa cuando el viento sopla del sur o del este.
- Sin pathfinding: los zombies se agolpan ante la ventana y la puerta, pero no rodean laberintos. El que choca con la puerta no deja marca.
- El jugador tiene un solo sprite. Nada en pantalla muestra la leña que falta. La cocina usa el sprite de Tiny Town.
- El fuego no quema la casa. Baseline de bench vieja: regrabarla.
- Roce: solo el jugador; las sombras no se inclinan.
- Siguen de antes: labrado sin surcos; petardo sin mecha; un zombie en llamas que agarra no quema; nadie deposita esporas.
