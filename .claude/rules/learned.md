# Reglas aprendidas

Una línea por regla, imperativa: qué hacer la próxima vez, no qué pasó. Máximo 40 líneas; al superarlas, `/retro` mueve las más antiguas o ya absorbidas a `docs/LEARNINGS.md`. Formato: `- [AAAA-MM-DD] <regla>. (<contexto en tres palabras>)`. Una regla que falla por segunda vez se marca `(reincidente)` y se convierte en hook, test o regla de lint.

- [2026-11-14] Todo desbloqueo se diseña como un verbo nuevo, nunca como un "+X %"; si una tarea lo pide, proponer el verbo equivalente. (GDD, pilares)
- [2026-11-14] Las decisiones se proponen en una línea con una recomendación y se espera el OK; no se implementan dos alternativas. (forma de trabajo)
- [2026-11-15] Entrega las pruebas en el teléfono como un APK instalable a mano; nunca dependas de USB ni de adb. (móvil sin cable)
- [2026-11-15] Saca los datos de depuración del teléfono desde la propia app, con un informe compartible. (móvil sin cable)
- [2026-11-15] Antes de proponer instalar una toolchain, busca instalaciones existentes en Homebrew y en el JAVA_HOME de otros proyectos. (toolchain ya instalada)
- [2026-11-15] Inspecciona PNG, sprites y capturas en un subagente que devuelva solo texto (índices, tamaños, coordenadas); nunca leas imágenes en el hilo principal. (contexto y tokens)
- [2026-11-15] Empieza cada tarea con `/fase X.Y` en una sesión limpia y ciérrala con `/fase cerrar`; nunca encadenes dos tareas en la misma sesión. (contexto y tokens)
- [2026-11-15] Cierra cada tarea con una sección "Para probar": pasos numerados (comando, URL, gestos) y qué debería verse en el juego; si no hay nada nuevo, dilo en una línea. (cierre de tarea)
- [2026-11-16] Antes de escribir "Para probar" de algo visual, comprueba headless que aparece con el seed por defecto del juego (o da la URL con `?new=1&seed=N`) y que no cae en un tile tapado por una estructura. (nodos invisibles 2.5a)
- [2026-11-16] Escribe los scripts de comprobación headless en el scratchpad de la sesión, nunca dentro del repo; ejecútalos con `pnpm probe <ruta>`. (scratch en el repo) (reincidente: 2.5c1)
- [2026-11-16] Antes de sacar conclusiones de una prueba headless que depende del clima, mira la lluvia y la humedad de ese día. (fuego bajo lluvia)
- [2026-11-17] Antes de proponer un modelo que depende del terreno, mide el mapa real (suelos, sombra) y estima con los números de content cuándo se dispara. (charcos casi nulos)
- [2026-11-17] Tras tocar el mapa o el balance de agua, compara `pnpm days -- --summary` con la versión anterior (`git stash`) y explica cada diferencia en los eventos de zombies. (hordas perdidas 2.5c1)
- [2026-11-17] Haz las sustituciones en lote en varios archivos con un script de python, no con bucles de zsh: zsh no parte `$var` en palabras. (goldens 2.5c1)
- [2026-11-17] Si `pnpm` no está en la shell, antepón `PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH`; no busques otra toolchain. (nvm perdido 2.5c2)
- [2026-11-18] Para comparar con la versión anterior usa `git stash -u`: sin `-u` los archivos nuevos se quedan y content no compila. (bench 2.6e2)
- [2026-11-18] No metas acciones nuevas en la rotación del selector de herramientas: una acción que no depende de la herramienta va en un botón propio con su icono. (silbar 2.6f)
- [2026-11-19] Diseña los edificios habitables a escala del jugador, con muros en los cuatro lados, interior visible y tejado que se oculta al entrar; enseña capturas de cada etapa a Fernando antes de cerrar. (casa básica 2.7e2)
- [2026-11-19] Antes de proponer un sistema existente como coste o consecuencia, comprueba que el jugador lo nota en el mundo; si no se ve ni cambia lo que puede hacer, no cuenta. (refugio pobre 2.7e)
