# Barbecho — Documento de diseño

Documento de diseño · exportado el 14 de noviembre de 2026 · Fernando Doglio

> Copia estática del documento vivo en Claude. La versión que se edita y comenta es la del doc; esta copia es para que Claude Code la consulte por secciones (Grep), nunca entera.

## Visión, tono y pilares

Barbecho es un juego cozy de granja, exploración y facciones ambientado quince años después de un apocalipsis zombie. Mezcla el cuidado y el ritmo diario de Stardew Valley con las ruinas y la política de facciones de Fallout. Pixel art, para móvil, con un mundo grande y sistémico que evoluciona según lo que hace el jugador.

**El apocalipsis ya pasó.** No es un juego de sobrevivir al colapso: la naturaleza se comió las ciudades, los zombies son casi un fenómeno natural y la pregunta es qué mundo construimos sobre las ruinas. Esa premisa permite lo cozy sin perder las apuestas.

Cuatro pilares que resuelven cualquier duda de diseño:

- **El apocalipsis ya pasó.** Los zombies son clima, no terror.
- **Todo deja huella.** Cada acción alimenta sistemas que se ven en el mapa.
- **Cuidar es progresar.** El poder viene de lo que produces y a quién se lo das, no de a cuántos matas.
- **Todo responde al tacto.** Cada interacción con un sistema se contesta en el mundo con feedback diegético: partículas, ondas, huellas, humo. Pisar un charco lo ondula y deja huellas de agua que se secan; el fuego chispea y deja ceniza; la cal levanta polvo. Si una acción cambia un sistema y no se ve en el sitio donde ocurrió, no está terminada.

**Público y tono.** Jugador objetivo de 14 años, tono PEGI 12-16. Violencia estilizada (los zombies se deshacen en esporas, sin sangre), pérdida de colonos posible pero con avisos, y temas maduros en las facciones.

**Ambientación.** Mediterránea: pueblos con plaza e iglesia, olivares, una ciudad costera inundada, supermercados abandonados. "El Antes" es 2010 y la nostalgia es la de esa década: iPhones con la batería muerta, pendrives, netbooks, Blackberrys, Wiis, routers, los primeros drones y Arduinos en garajes. Nada de la Americana de los 50 que ya es de Fallout.

**Referencias.** Stardew Valley (loop diario, relaciones), Fallout (facciones, ruinas, elegir quién eres), RimWorld (colonos e historias emergentes), Kenshi y Mount & Blade (facciones simuladas), Project Zomboid (zombies sistémicos), Spiritfarer (tono emocional ante la pérdida).

**Reglas transversales.** Cero misiones escritas: el mundo genera las razones. Todo lo que se desbloquea son verbos, no números. Cada sistema tiene que tocar al menos a otros dos.

Título provisional: *Barbecho*, la tierra en reposo que vuelve a dar fruto.

![Mapa de sistemas: cada sistema alimenta al menos a otros dos](img/mapa-de-sistemas.png)

Los estímulos y el Micelio son el corazón: casi todo lo que hace el jugador pasa por ellos antes de llegar a facciones y economía. Las flechas son las dependencias que cada sección detalla.

## Loop central: día cozy, noche peligrosa

Un día de juego es una sesión de 8 a 12 minutos y se guarda al amanecer. El día es Stardew; la noche es la decisión.

**Día.** Cultivar, construir, craftear, procesar, comerciar, hablar con colonos y facciones, explorar cerca de casa. Los zombies están aletargados y son esquivables.

**Atardecer.** La decisión diaria: refugiarse o salir. Siempre se ve venir (luz, música, los animales se inquietan), nunca sorprende.

**Noche refugiado.** Cozy de puertas adentro: cocinar, leer los libros encontrados, reparar, escuchar la radio de las facciones, cuidar heridos, planear el día siguiente. La granja sigue emitiendo huella (luz, humo), así que refugiarse también se diseña.

**Noche fuera.** Las ruinas de noche tienen el mejor botín porque nadie más se atreve, pero los zombies están activos y las hordas se mueven. Es el espacio del explorador y del que necesita algo urgente (un antifúngico, una pieza).

**Amanecer.** Guardado, resumen del día y entrada en la Crónica. El jugador ve en una pantalla qué cambió en el mundo mientras dormía.

El ritmo a escala de semana lo da el tablón de necesidades y los contratos; a escala de estación, el clima y las cosechas; a escala de año, el mapa de facciones y el tren.

## Estaciones y clima

El calendario es una capa estratégica: cada estación invierte el riesgo y cada año se juega distinto.

| Estación | Zombies | Granja | Qué se hace |
| --- | --- | --- | --- |
| Primavera | Despiertan, dispersos | Siembra, cría | Reconstruir, negociar, plantar |
| Verano | Pico de actividad, hordas grandes | Producción máxima | Defender, procesar, vender |
| Otoño | Activos, se agrupan | Cosecha, festival | Almacenar, festival (hace ruido), contratos de invierno |
| Invierno | Congelados o lentísimos | Nada crece, se vive de reservas | Explorar lejos, limpiar micelio, grandes obras |

El clima actúa sobre los mismos sistemas que todo lo demás, nunca como evento aislado:

- **Lluvia.** Enmascara el ruido (puedes ser escandaloso bajo la tormenta) y borra el olor, pero la humedad alimenta al hongo. Proteger de zombies y proteger de esporas tiran en direcciones opuestas.
- **Viento.** Decide hacia dónde viaja tu olor, tus esporas y tu humo. Una dirección de viento convierte una trampa de fuego en un incendio en tu propio trigo.
- **Tormenta.** Los truenos atraen y dispersan a la vez; las alarmas de coche de 2010 se disparan con la lluvia y llaman hordas.
- **Nieve y hielo.** Ralentiza a los agentes, duerme las esporas, cierra pasos de montaña y abre ríos helados como atajos.
- **Calor.** Acelera la pudrición de los alimentos y la actividad zombie; el riego pasa a ser obligatorio.

Los precios siguen el ciclo: comida barata en la cosecha, carísima a finales de invierno. Almacenar bien (silos, bodegas, sal) es tan importante como producir.

## Sistema de estímulos: sonido, olor, luz y fama

Los zombies son agentes individuales con reglas locales, y la "huella" son campos físicos que se propagan de verdad. Las hordas no existen como entidad: una horda es lo que pasa cuando suficientes zombies comparten un estímulo.

| Campo | Cómo se propaga | Qué lo bloquea o reduce | Quién lo emite |
| --- | --- | --- | --- |
| Sonido | Impulso que se expande y decae | Paredes, distancia, lluvia (enmascara) | Herramientas, motores, disparos, animales, festivales, truenos, Gritones |
| Olor | Campo que el viento arrastra y persiste horas | Agua, lluvia, sal, viento contrario | Cocina, ganado, compost, cadáveres, el propio jugador |
| Luz | Línea de visión, solo de noche | Paredes, persianas, niebla | Ventanas, hogueras, focos, bengalas, pantallas |
| Fama (solo humanos) | Rumor que viajan caravanas y radios | Discreción, sobornar a los Chatarreros | Riqueza visible, victorias, contratos grandes |

**Reglas del agente zombie.** Tiene sensores para los tres campos y memoria corta ("algo sonó por allí"). Sigue el estímulo más fuerte que recuerda. Regla de rebaño: si el zombie de al lado se pone en marcha, yo también. Si no hay estímulo, deriva hacia el micelio más cercano, que es su casa.

**Por qué es emergente.** Todo el mundo emite: el generador de la Guardia, las vacas de la Comuna, una alarma de coche, un incendio, un Gritón. Los campos se suman y el viento los mueve, así que ningún resultado está escrito. Las hordas se forman, se parten y se funden solas.

Ejemplo de cadena sin guion: el jugador pone un altavoz junto al río para desviar una horda de su granja. La horda pasa por donde patrulla la Guardia, que dispara; los disparos despiertan a los Durmientes de la fábrica; la masa pisotea los cultivos de la Comuna; la Comuna culpa a la Guardia y rompe su pacto. La Crónica lo registra y el jugador solo puso un altavoz.

**Herramientas del jugador.** No hay "habilidad de distraer": cualquier cosa que suene, brille o huela es una herramienta. Piedras, radios, petardos, bengalas, fuego, un animal muerto, un ventilador que cambia la dirección del olor.

**Dos escalas.** Cerca del jugador, agentes individuales con los campos a resolución completa. En regiones lejanas, la misma lógica a grano grueso (densidades por zona, migraciones entre regiones), para que las hordas lleguen desde fuera del mapa visible y las facciones sufran presión aunque el jugador no mire.

## Zombies

Pocos tipos, cada uno con un papel sistémico claro. Un zombie solo es manejable; el peligro es la masa y el ruido que haces al enfrentarte a ella.

| Tipo | Comportamiento | Papel en el sistema | Cómo se gestiona |
| --- | --- | --- | --- |
| Errante | Lento, deriva hacia el micelio, sigue estímulos | La masa de las hordas | Sigilo, cuerpo a cuerpo silencioso, desvío |
| Gritón | Al detectar algo emite un sonido enorme | Convierte un encuentro en una horda | Matarlo primero y en silencio, o alejarse |
| Hinchado | Lento, al reventar libera una nube de esporas | Contamina cultivos y sube la exposición | A distancia, cal, nunca cerca del trigo |
| Durmiente | Hiberna en edificios, despierta con ruido o luz | Hace peligrosas las ruinas y las fábricas | Explorar en silencio, linterna apagada, invierno |

**Los vecinos.** Algunos errantes son los antiguos habitantes del pueblo y se reconocen por la ropa o por una foto en su casa. Darles descanso (enterrarlos, llevar un objeto a su tumba) es una de las pocas cosas con sabor a misión, y su casa queda para el jugador. Tono Spiritfarer: tristeza, no horror.

**Estilización.** Al caer se deshacen en esporas y dejan un rastro de micelio, no sangre. El pixel art los hace legibles de un vistazo por silueta y color.

**Regla del mundo: todo el que muere, gira.** Todos llevan el hongo. Un cadáver humano sin enterrar o quemar se levanta en uno o dos días. Esta regla une el combate humano con el sistema zombie y con el micelio, y hace que la opción no letal sea la inteligente, no la moralista.

**Cadáveres.** Se apilan, bloquean pasos y, si no se limpian (quemar, cal, enterrar), suben la esporulación de la zona. Una zona de matanza descuidada es un jardín de micelio en dos estaciones.

## La infección: el Micelio

La infección es un hongo y se modela como un ecosistema, no como un dado. Cada casilla del terreno tiene un nivel de **esporulación** (0 a 100) que sube, baja y se difunde con reglas simples.

|  | Sube con | Baja con |
| --- | --- | --- |
| Esporulación de una casilla | Humedad, sombra, materia orgánica (compost, cadáveres), cercanía de micelio, Hinchados | Sol directo, sal, cal, fuego, drenaje, plantas antagonistas |
| Difusión | Viento (nubes de esporas), red subterránea por suelo húmedo | Barreras de sal, zanjas, cortar la red |

**Nodos.** Cuando una casilla satura brota un cuerpo fructífero. Un nodo emite esporas de forma continua y atrae zombies: para ellos el micelio es casa. Cortarlo da muestras de investigación, pero libera una nube al hacerlo.

**La red.** Los nodos se conectan por debajo siguiendo la humedad. Es el sistema territorial de los zombies: donde hay micelio se juntan, donde se limpia se van. Limpiar es el juego largo, y cortar la red en el punto correcto vacía una región entera.

**Visibilidad.** Al principio solo se ven los nodos. Una lámpara UV de 2010 o la habilidad de Micología revelan la capa de esporulación; la investigación revela la red.

**Efectos.**

- **Plantas.** La esporulación de la casilla y la cepa dan una probabilidad de mutación. A niveles bajos la mutación es una oportunidad; a niveles altos la cosecha se pierde y la casilla se vuelve nodo.
- **Animales.** Pastar en tierra contaminada los muta con el tiempo o los enferma. La fauna salvaje cerca de nodos ya viene mutada: ahí están los animales raros.
- **Personas.** Medidor de **exposición** que sube en nubes, agarrones y mordiscos, y baja con descanso, sol y antifúngicos. Umbrales: tos, fiebre y "el giro", que tarda días. Muerden a un colono y hay cuatro días para conseguir antifúngico.

**Control.** Cal y sal (barato, local), fuego (eficaz, ruidoso, se propaga), drenaje y tala de sombra (lento, permanente), plantas antagonistas (cozy, necesitan cría), quemar o enterrar cadáveres (higiene diaria), antifúngicos (Biblioteca o síntesis propia).

**Tensiones.** La lluvia protege de los zombies y alimenta al hongo. El fuego mata esporas y llama hordas. El compost mejora la tierra y la contamina. El Coro cultiva nodos a propósito; la Guardia los quema sin preguntar y arrasa cosechas en el proceso.

## Granja, cultivos mutados y cría

La granja es la fuente de poder del jugador: lo que produce decide qué facción crece. La base es Stardew; la capa nueva es la genética.

**Cultivos base.** Trigo, maíz, girasol, patata, tomate, hierbas, olivo y vid, con estación y necesidades de agua y sol. El girasol y el maíz son además combustible (aceite y alcohol).

**Mutaciones como rasgos heredables.** Una planta cultivada con esporulación baja puede mutar; el rasgo se guarda en la semilla. Cruzar cepas fija rasgos: es cría selectiva al estilo cozy, con libreta de cepas y nombres propios.

| Rasgo | Efecto | Uso |
| --- | --- | --- |
| Luminiscente | Emite luz de noche | Alumbrar sin generador; atrae de noche |
| Repelente | Los zombies evitan la casilla | Vallas vivas, pasillos seguros |
| Resistente | No muta ni se pierde con esporas altas | Cultivar cerca de nodos |
| Tóxica | Daña a quien la come | Cebo contra zombies y plagas, veneno |
| Gigante | Rendimiento alto, consume más agua | Contratos grandes |
| Antagonista | Baja la esporulación alrededor | Limpieza pasiva de terreno |

**Una cepa es propiedad.** Vender semillas de una cepa fijada la regala al mundo: en dos estaciones la tiene todo el mundo y el monopolio desaparece. Vender el producto, no la semilla, es la jugada del granjero listo.

**Procesamiento.** Trigo a harina a pan; girasol a aceite a biodiésel; hierbas a tintura a antifúngico; leche a queso. Cada paso multiplica valor y pide instalación, energía y tiempo. Se automatiza con el sistema de componentes (temporizador + manivela + prensa).

**Almacenamiento.** Los alimentos caducan: el grano aguanta, la fruta no, la carne solo con sal o frío. Silos, bodegas y salazones son estrategia, y todo almacén húmedo es un nodo en potencia.

## Fauna mutada y domesticación

Domar es un reto en tres fases, corto, ni automático ni frío. La mutación del animal es siempre el giro que cambia la receta.

1. **Acercamiento (sigilo táctico).** El animal tiene un cono de percepción y ciclos de distracción (come, duerme, mira). Se avanza cuando no mira y se congela cuando sí. Cada especie tiene temperamento: asustadizo, agresivo o curioso, y se descubre observando o en notas de la Biblioteca.
2. **Ofrenda.** Hay que averiguar qué come, y en los mutados no es obvio: el perro de seis patas quiere hongos luminiscentes. Ofrenda correcta abre el vínculo; incorrecta lo espanta.
3. **Vínculo (minijuego).** El latido del animal pulsa en pantalla y el jugador toca en sincronía. La mutación altera el patrón: doble latido, arritmia, se acelera con luz (a ese se le doma de noche). Tres sincronías seguidas y es tuyo.

**Fallo y coste.** Si falla, el animal huye y se pierde el día; si es raro, puede mudarse de zona. Domar cerca de un nodo sube la exposición. Un animal ya domado puede ayudar a calmar a otro.

**Dificultad.** Escala con la rareza del animal, no con el nivel del jugador. La habilidad de Doma amplía el margen de sincronía y revela el temperamento antes de acercarse.

| Animal (ejemplos) | Mutación | Oficio |
| --- | --- | --- |
| Perro de seis patas | Doble latido | Olfatea esporas, avisa de hordas |
| Caracol gigante | Lentísimo, sin miedo | Carga pesada por rutas peligrosas |
| Gallina luminosa | Brilla de noche | Luz sin generador, señuelo móvil |
| Cabra espinosa | Agresiva, acorazada | Espanta zombies sueltos, corta maleza |
| Lechuza de esporas | Nocturna, inmune | Explora de noche, marca Durmientes |

**Cría.** Los domados se crían para fijar rasgos como las plantas. Una pareja de perros con buen olfato da camadas que avisan antes. Los animales raros valen muchísimo en subasta.

## Combate contra zombies

Un zombie solo siempre se puede matar; la pregunta es con qué y si conviene. Cada enfrentamiento cuesta ruido, durabilidad, resistencia y exposición, así que el combate es una decisión económica más.

**Las armas se definen por propiedades, no por daño.** Ruido, alcance, empuje, tipo de daño y durabilidad. Contundente aturde, cortante derriba, fuego se propaga, caída y aplastamiento vienen del entorno.

| Arma | Ruido | Alcance | Daño | Nota |
| --- | --- | --- | --- | --- |
| Pala | Bajo | Corto | Contundente | Herramienta de granja; empuja |
| Hacha | Bajo | Corto | Cortante | Herramienta; lenta, derriba |
| Guadaña | Bajo | Medio, arco | Cortante | Herramienta; golpea a varios |
| Horca o lanza | Bajo | Medio | Perforante | Mantiene distancia, segura |
| Bate o martillo | Bajo | Corto | Contundente | Gran empuje |
| Tirachinas | Silencioso | Medio | Leve | Munición infinita; distrae |
| Ballesta | Silencioso | Largo | Perforante | Se recuperan los virotes |
| Pistola de clavos | Medio | Medio | Perforante | Crafteada, munición de chatarra |
| Arma de fuego | Muy alto | Largo | Alto | Llama hordas; munición de la Guardia |
| Petardos y bengalas | Alto / luz | Lanzado | Ninguno | Señuelo sonoro y lumínico |
| Bolsa de cal | Bajo | Lanzado | Ralentiza | Mata esporas; ciega humanos |
| Cóctel incendiario | Medio | Lanzado | Fuego | Se propaga; limpia micelio |

**Ritmo.** Derribar y rematar en dos pasos. Esquive con swipe. Agarrón del zombie que se resuelve con toques rápidos y sube la exposición. Barra de resistencia para que nadie siegue una horda a mano.

**Sigilo con los mismos campos.** Agachado se reduce el ruido; la linterna delata; una piedra lanzada gira todas las cabezas. Los Durmientes hacen de las ruinas un juego de sigilo más que de combate. No hay mecánica de sigilo aparte: es el sistema de estímulos visto desde el jugador.

**Las herramientas son las armas.** El granjero pelea con lo que tiene en la mano. Mejorar la pala (Mecánica) mejora la herramienta y el arma a la vez, y el inventario se mantiene pequeño.

**Daño al jugador.** Heridas en vez de vida abstracta: una pierna herida hace cojear, un brazo herido baja la puntería. Se curan con descanso y medicina, y afectan a los días siguientes.

## Combate contra humanos

Los zombies son muchos y tontos; los humanos son pocos y listos. El combate humano es un problema distinto, no más de lo mismo con otro sprite, y empieza antes del primer golpe.

**Qué hace distinto a un humano.** Usa los mismos campos (oye, ve) pero con cerebro: se cubre, se retira, pide refuerzos, rodea. Y tiene **moral**: no lucha hasta morir. Cuando su moral cae, huye o se rinde.

**Qué baja la moral.** Bajas y heridas en su grupo, un disparo al aire, la reputación del jugador (si arrasó tres campamentos, huyen al verlo), un animal mutado grande, zombies acercándose, perder al líder.

**Verbos que no existen contra zombies.** Intimidar, emboscar, capturar, robar, negociar, dejar ir. Muchos encuentros terminan sin pelea.

**Cuando un humano cae, el jugador elige:** dejarlo, atarlo, robarle, reclutarlo, entregarlo a una facción o rematarlo. No hay medidor de karma: solo reputación por facción, la opinión de los colonos y la Crónica. Como todo el que muere gira, matar a diez bandidos a tiros deja diez zombies, un nodo en gestación y una región que oyó los disparos. La opción no letal es la táctica, no la moraleja.

**Bandidos como fenómeno económico.** No aparecen porque sí: nacen de la escasez. Cuando una facción colapsa, una cosecha se pierde o un pueblo pasa hambre, parte de su gente se vuelve carroñera. Acaparar comida fabrica bandidos; alimentar la región los reduce, y muchos se reclutan porque solo tenían hambre.

**El asalto.** La fama atrae bandidos a la granja. Primero llega un explorador a mirar (se le puede detectar, seguir hasta su campamento o dejar ir y preparar la bienvenida); días después el asalto, casi siempre de noche. Aviso, preparación y defensa siguen el ritmo del loop diario.

**Nombres y venganza.** Cada humano tiene nombre, grupo y vínculos. Matas a uno y su hermano viene a por ti dos estaciones después. Una regla simple que genera historias que nadie escribió.

**Combate a tres bandas.** Toda pelea humana hace ruido y llama zombies. Un tiroteo es una carrera contra la horda que viene, y ambos bandos lo saben. Atraer una horda al campamento bandido es legítimo, sucio y ruidoso.

**Leyes y testigos.** La Guardia castiga el asesinato en su territorio, la Comuna destierra, el Coro perdona pero recuerda. Sin testigos no hay reputación perdida, pero los Chatarreros compran rumores. Hay recompensas en ambos sentidos: pueden poner precio al jugador y mandar cazadores, y el jugador puede ponérselo a alguien.

**Si el jugador cae.** No hay muerte: despierta en algún sitio, y dónde depende del mundo. Lo rescató un colono, una facción aliada (y ahora le debe), lo capturó el enemigo (rescate), o despertó en el campamento del Coro con una conversación incómoda. Perder duele y genera historia, no reinicia.

**Controles.** Los mismos que contra zombies, más cobertura automática tras objetos, ayuda de puntería y derribo no letal por la espalda.

## Trampas y automatización: sistema de componentes

Cada componente hace una cosa y expone una señal; una trampa es un grafo. El mismo sistema automatiza la granja (aspersores con temporizador, comederos, puertas), así que el jugador lo aprende en contexto cozy y lo usa en contexto letal.

| Familia | Componentes | Qué hacen |
| --- | --- | --- |
| Sensores | Placa de presión, cable trampa, fotocélula, temporizador, micrófono, detector de esporas, palanca, receptor de radio (el móvil de 2010 como mando), contador | Emiten una señal cuando pasa algo |
| Lógica (opcional) | Placas Arduino encontradas: Y, O, NO, retardo, cerrojo, alternador | Combinan señales; sin ellas las trampas simples funcionan igual |
| Actuadores | Cuchilla, martillo o peso, pinchos, trampilla y foso, muelle o catapulta, red, barrera, aspersor (agua, cal o gasolina), altavoz, foco (normal o UV), ventilador, alarma, descarga eléctrica, bombona de gas | Actúan sobre el mundo al recibir señal |
| Energía y transmisión | Cuerda, polea, manivela, batería, panel solar, generador (hace ruido) | Mueven y alimentan; la energía es la restricción |

**Física que lo vuelve emergente.** Tipos de daño (cortante, contundente, fuego, caída, aplastamiento) y empuje. Los zombies empujados al agua se hunden. El fuego se propaga por hierba y madera. Las estructuras tienen vida. Los cadáveres se apilan, bloquean y, sin limpiar, crean micelio.

**Todo el mundo pisa.** Animales, colonos y exploradores de facciones activan sensores. Un altavoz activa micrófonos ajenos, así que las trampas se encadenan a distancia. Las hordas pisotean y desgastan trampas, que hay que rearmar salvo que tengan motor.

**Humanos contra trampas.** Ven un cable a plena luz, esquivan el camino iluminado y desactivan lo obvio. Contra ellos hacen falta ocultación, lógica y engaño: la trampa visible como señuelo de la escondida, el retardo para que pase el primero y caiga el segundo, el altavoz que les echa zombies encima. Y la familia no letal: redes, fosos, trampillas, cal que ciega, humo. Contra zombies el sistema premia cantidad; contra humanos, ingenio.

**Recetas que nadie diseñó (implícitas en los componentes):**

- Micrófono detecta la horda, enciende el altavoz junto al río para desviarla, y un ventilador aleja las esporas de los cultivos.
- Fotocélula apaga las luces de la granja al anochecer y enciende un foco señuelo a 200 m, donde un cable trampa abre un foso con aspersor de cal.
- Detector de esporas dispara cal sobre el trigo cuando pasa un Hinchado.
- Placa de presión en el establo abre la puerta del pasto cuando sale la vaca (automatización cozy).
- Aspersor de gasolina con el viento cambiado: adiós cosecha. El sistema también sale mal, y eso es parte del diseño.

**Interfaz móvil.** Colocación en rejilla, toque para conectar cables, señales visibles al activarse. Un modo de prueba de día para disparar la trampa a mano y verla funcionar antes de la noche.

## Construcción y fabricación

Sin muros no hay granja: la defensa de la noche empieza por cercar lo que cultivas. Pero construir no es un menú que escupe edificios; es trabajo en el sitio, con ruido y a la vista.

**El banco de trabajo fabrica piezas.** Todo lo que lleva varias partes sale del banco: tablas y estacas de la leña, bisagras y clavos de la chatarra, y los componentes de trampa. Es una estación como la cocina o la prensa, con su menú de recetas a dos toques (acercarse y abrir, elegir); nada de rejilla de crafteo. Serrar y martillar hacen ruido: de noche, el banco atrae, así que dónde lo pones importa (dentro de la valla, lejos de la casa). Las recetas nuevas se aprenden como verbos (un plano encontrado en una ruina, ver cómo se arma algo con Mecánica), nunca como números.

**Las estructuras se alzan en su sitio.** Casa, vallas, barricadas y porteras se levantan donde van, aportando piezas y martillando por etapas. Cada golpe suena donde estás y la obra se ve crecer. Mientras construyes estás expuesto, y eso forma parte de decidir cuándo hacerlo.

**Vallas, barricadas y porteras.** Un tramo terminado choca con todo y corta la vista, pero deja pasar el sonido. La portera se coloca como un tramo más y el botón la abre y la cierra, con chirrido: cerrada, los zombies no pasan ni la abren; abierta, pasa todo el mundo, también ellos. Una horda que empuja marca y astilla la valla hasta tumbar un tramo, que se repara con el mismo verbo. Las vallas vivas (plantas con el rasgo Repelente) son la versión cozy y lenta de lo mismo.

**Cuánto cuesta, siempre igual.** Un solo elemento muestra costes en todo el juego: el chip de coste, con el icono del material y cuánto tienes de lo que necesitas (🪵 3/6), en rojo si falta. Sale en las recetas de las estaciones (la fila se apaga si no alcanza); sobre el fantasma de una pieza mientras la colocas (al arrastrar un tramo largo, el total); y en el botón al levantar («Levantar · 🪵 2/6»). En el mundo, lo aportado se apila junto a la obra (un montón de tablas que crece) y la huella marcada con cuerda y estacas se completa por etapas: lo que falta se ve en el sitio, no solo en un menú.

## Facciones y alianzas

Cinco facciones simuladas, cada una con necesidades, territorio, un líder con disidentes y una postura ante la infección. Se expanden o contraen según lo que consiguen, y como la granja del jugador es la mayor productora de la región, a quien le vende crece.

| Facción | Quiénes son | Necesitan | Postura ante el hongo | Cómo tratan | Su ley |
| --- | --- | --- | --- | --- | --- |
| La Comuna | Agricultores pacifistas | Semillas, brazos, protección | Convivir y limpiar despacio | Favores: lo que das vuelve en trabajo, semillas y gente | Destierro |
| La Guardia | Restos del Estado o del ejército | Combustible, munición, comida | Quemar sin preguntar | Economato: precios fijos, racionamiento, impuestos | Castigo, reclutamiento forzoso |
| Los Chatarreros | Nómadas comerciantes | Cualquier cosa rara, rutas seguras | Indiferentes mientras se comercie | El mercado: regateo, subastas, emiten los vales | La del que paga |
| El Coro | Culto que ve el hongo como siguiente paso | Muestras, gente, silencio | Cultivarlo; parecen calmar hordas | Regalan y esperan reciprocidad | Perdonan, pero recuerdan |
| La Biblioteca | Científicos y maestros en una vieja universidad | Libros, datos, muestras, protección | Investigar la cura | Pagan en conocimiento e investigación | Expulsión del saber |

**Simulación.** Cada facción tiene stock y consumo por bien, población, moral y territorio. Alimentada, crece y expande; hambrienta, se contrae y suelta bandidos. Las facciones comercian entre sí por caravanas y pelean por puestos.

**Alianzas en tres niveles.**

1. **Pacto comercial.** Mejores precios, acceso a su tablón y a sus rutas.
2. **Defensa mutua.** Mandan ayuda en un asalto; sus enemigos pasan a ser los tuyos; piden lo mismo.
3. **Integración.** Envían colonos, su bandera ondea en la granja, comparten tecnología; te cobran tributo o lealtad.

Las traiciones son posibles en ambos sentidos. Las facciones pueden entrar en guerra, fusionarse, colapsar o ser arrasadas por una horda que el jugador redirigió. Los líderes cambian; el jugador puede influir en la sucesión apoyando a un disidente.

**Guerra como simulación territorial.** No es un juego de estrategia: los puestos cambian de manos según suministro, moral y presión zombie. El jugador influye donde es fuerte: suministrando, cortando una ruta, saboteando un generador, defendiendo un puesto, pasando información o abriendo un tramo de tren que mueve tropas. Las guerras largas alimentan a las hordas (todo el que muere gira), así que arruinan a todos.

**Consecuencias visibles.** Carreteras despejadas, caravanas circulando, un pueblo iluminado de noche cuando prospera, atalayas nuevas, campos sembrados, o ruinas y micelio donde hubo un puesto. El mapa cuenta el estado del mundo sin menús.

## Asentamiento y colonos

La granja crece con gente, y la gente tiene opinión. Relaciones al estilo Stardew con un toque ligero de RimWorld: personalidad, oficio, necesidades y reacción a lo que hace el jugador.

**Reclutamiento.** Supervivientes encontrados explorando, bandidos rendidos, colonos enviados por una facción integrada, antiguos vecinos que vuelven cuando el pueblo es seguro. Nunca por menú: alguien llega porque el mundo lo trajo.

**Trabajo.** Cada colono tiene uno o dos oficios (cultivar, rebuscar cerca, cocinar, reparar, vigilar, cuidar animales) y trabaja solo mientras el jugador explora. Mejoran con el uso, como el jugador.

**Necesidades.** Comida, techo, descanso, seguridad y algo de moral (café, música, el festival). No quieren vales: quieren cosas. Un colono descontento rinde menos y acaba marchándose.

**Opinión.** Reaccionan a las alianzas y a cómo trata el jugador a los capturados. La pacifista se marcha si te alías con la Guardia; el exguardia no trabaja con el Coro. Esto hace que la política tenga coste dentro de casa.

**Exposición y heridas.** Tienen el mismo medidor de exposición y el mismo sistema de heridas que el jugador. Un colono mordido es una cuenta atrás de cuatro días y una razón para salir de noche.

**Pérdida.** Por defecto, pérdida permanente con avisos (fiebre visible, la Crónica anota el riesgo). Modo suave en opciones: los caídos se recuperan tras semanas. Un colono muerto sin enterrar vuelve, y es uno de los momentos más duros del juego.

**Visitas.** Los colonos tienen vínculos fuera: familia en la Comuna, un hermano en la Guardia. Traen rumores, peticiones y a veces problemas. Son el canal por el que las facciones entran en la cocina del jugador.

## Mundo, exploración y el tren

El mundo es grande y se abre por regiones; el viaje rápido es diegético, porque se repara. Abrir una ruta es una decisión política y económica, no un menú.

**Estructura.** La granja en el centro, el pueblo al lado, y regiones hechas a mano conectadas por una vieja línea de tren, carreteras y puentes. Cada región tiene un carácter (el valle agrícola, la costa inundada, la sierra, el polígono industrial, la ciudad) y una facción dominante.

**La infraestructura como megaproyecto.** Reparar la estación, un puente o un tramo de vía es el Centro Comunitario de Stardew a escala de mundo. Al terminarlo, el mapa se enciende: caravanas, tropas y colonos empiezan a circular, y los precios de las dos regiones convergen.

**Regla de las tres llaves.** Todo tramo tiene al menos tres formas de abrirse, para que ninguna alianza sea obligatoria:

| Llave | Cómo | Coste | Quién gana |
| --- | --- | --- | --- |
| Social | Proyecto conjunto con una facción | Rápido y barato; coste político | La facción: entran sus caravanas y su influencia |
| Técnica | Lo construye el jugador con investigación y materiales | Lento, caro | El jugador: la región queda neutral, el peaje es suyo |
| Exploratoria | Encontrar la ruta alternativa (túnel, vado, comarcal con Durmientes) | Riesgo, tiempo | Nadie; la ruta es secreta hasta que se usa |
| Sucia | Comprar, chantajear o atraer una horda al puesto que controla el paso | Reputación, enemigos | Quien quede en pie |

**Quien abre la ruta es dueño del tráfico.** Elegir llave es elegir quién gana poder. Los Chatarreros pueden no querer que se abra el tren, porque la escasez es su negocio.

**Exploración.** Ruinas de 2010 con Durmientes, búnkeres, supermercados, un observatorio, una universidad, una central. El botín son datos (pendrives, discos), piezas, libros, semillas y objetos de nostalgia. La carga limitada obliga a elegir qué traer.

**Transporte.** A pie, carretilla, bicicleta, el caracol gigante, carro con mula, un coche que bebe el biodiésel que podrías vender, y el tren cuando funciona. La ruta corta siempre pasa por el nodo de micelio.

**El mapa.** Muestra lo que el jugador sabe, no lo que hay. Niebla por regiones, hordas visibles días antes como manchas que se mueven, y capas que se desbloquean con habilidad e información (esporas, demanda, territorio).

## Economía y comercio

Los precios emergen del stock, hay una sola moneda, el transporte es el coste real y la información es un recurso. Con esos cuatro principios el comerciante tiene un juego propio sin una sola misión escrita.

**Moneda única: los vales.** Papel emitido por los Chatarreros y aceptado por todos. Simplifica la lectura para el jugador. Las demás facciones conservan su modo de trato (ver tabla de facciones), pero todo se liquida en vales. Opción para una fase posterior: que el valor del vale flote con la salud de los Chatarreros, de modo que su colapso sea inflación y no papel mojado.

**Precios que respiran.** Cada facción tiene, por bien, un stock, un consumo por estación y una producción propia; el precio sale de la relación entre lo que tienen y lo que necesitan. Vender baja el precio; una cosecha perdida lo dispara. Las caravanas cierran las diferencias entre regiones con el tiempo, salvo que la ruta esté cortada. El comerciante gana con un mundo desconectado; el proveedor, con uno conectado.

| Bien | El giro |
| --- | --- |
| Comida | Caduca; barata en cosecha, carísima a fin de invierno |
| Combustible | La gasolina de 2010 ya no sirve: es biodiésel y alcohol, o sea, agrícola. El granjero mueve los camiones de la Guardia |
| Medicinas | Antifúngicos sobre todo; la Biblioteca los hace, el jugador puede aprender |
| Munición | Monopolio de la Guardia hasta investigar recarga |
| Semillas | Una cepa fijada es propiedad: venderla la regala al mundo |
| Datos y libros | Pendrives, discos, libros; moneda de la Biblioteca |
| Muestras | Esporas, tejido, nodos; las quieren Biblioteca y Coro |
| Chatarra y componentes | La base del sistema de trampas |
| Animales domados | Precios altísimos en subasta |
| Nostalgia | Café, chocolate, pilas, un mp3 que funciona: no sirven para nada y por eso valen; demanda disparada antes de festivales |

**Modos de trato por facción.** Chatarreros: regateo (minijuego corto que mejora con Comercio), subastas de objetos raros, feria itinerante que hay que localizar. Guardia: economato de precios fijos y racionamiento. Comuna: precios justos y limitados, con favores que vuelven en trabajo y gente. Coro: regalan y esperan reciprocidad. Biblioteca: pagan en investigación adelantada.

**El tablón de necesidades.** Cada facción publica lo que le falta, en un tablón físico y por radio, generado por el simulador de stock. Las demandas desaparecen cuando alguien las cubre, sea el jugador u otro. Es el sustituto de las misiones.

**Contratos de suministro.** Tantas unidades por semana durante una estación a precio pactado. Cumplir da reputación y estabilidad; fallar porque una horda arrasó el trigo tiene consecuencias. Es donde el jugador empieza a pensar en defensas por motivos económicos.

**Logística.** Peso y volumen limitados; carretilla, bici, caracol, carro, coche, tren. Se puede contratar una caravana (cara, segura mientras la ruta lo sea) o mandar a un colono con el carro (barato, arriesgado, y la Crónica dirá qué pasó).

**Información.** No se conoce el precio del valle de al lado salvo que alguien lo cuente: radio, rumores de Chatarreros (que los venden), viajes propios, un dron de 2010. Un explorador puede vivir de vender precios y rutas. La información caduca.

**Consecuencias macro.** Escasez fabrica bandidos. Abundancia hace crecer a la facción alimentada, que demanda más y expande territorio. Monopolios: el único productor de biodiésel decide cuándo se mueve la Guardia, y la Guardia reacciona. Embargos en ambos sentidos. Contrabando: armas al Coro o munición a la Comuna por el túnel, con riesgo y testigos. Inflación: inundar el mercado de trigo baja el valor de todo lo que vale trigo.

**Sumideros.** Materiales para tren y puentes, instalaciones de investigación, impuestos de la Guardia, tributo de alianza, rescates, subastas de animales y semillas, y las necesidades de los colonos, que quieren café y pilas.

**Interfaz.** Dos bandejas y una barra de equilibrio. Venta rápida con socios conocidos para no regatear cada repollo. Capa de demanda sobre el mapa que se revela con habilidad e información.

## Investigación

Cada tecnología desbloquea verbos, no números: un sensor nuevo, una cepa, una habilidad de doma. Nada de "+10 % de daño".

**Tres insumos.** Toda investigación pide **muestras** del campo (esporas, tejido, piezas), **datos** encontrados (libros, discos duros, móviles de 2010) y **tiempo** en una instalación. Así la exploración alimenta la ciencia y la ciencia da razones para explorar.

| Rama | Qué desbloquea | Facción que la acelera |
| --- | --- | --- |
| Agronomía | Cepas, invernaderos, riego, cría selectiva | La Comuna |
| Micología | Detección de esporas, control, mapa de la red; al final la bifurcación cura o simbiosis | La Biblioteca (cura), el Coro (simbiosis) |
| Mecanismos | Componentes de trampas y automatización, mejoras de herramientas | Los Chatarreros |
| Energía | Baterías, solar, generadores silenciosos, electricidad en trampas | La Guardia |
| Medicina | Antifúngicos, tratamiento de heridas, cirugía | La Biblioteca |
| Zoología | Doma avanzada, cría animal, híbridos | La Comuna |
| Comunicaciones | Radio para escuchar a las facciones, emitir señuelos, drones de 2010 | La Guardia |
| Recuperación de datos | Planos y lore de los dispositivos del Antes | La Biblioteca |

**Todo es alcanzable en solitario.** Una facción acelera su rama, pero ninguna la bloquea. Coherente con la regla de las tres llaves.

**Bifurcaciones exclusivas.** Dos o tres decisiones cierran la otra opción para esa partida y dan rejugabilidad: cura contra simbiosis, armas de fuego artesanales contra electricidad, drones contra cría de lechuzas exploradoras.

**Instalaciones.** Un banco de trabajo al principio (ver Construcción y fabricación); después un laboratorio, un invernadero de pruebas, un taller de radio. Cada instalación tiene huella (luz, ruido) y hay que decidir dónde ponerla.

## Habilidades por uso

Las habilidades suben haciéndolas, sin puntos que repartir, y lo que dan es sobre todo percepción y margen, no estadísticas.

| Habilidad | Sube con | Qué da |
| --- | --- | --- |
| Agricultura | Sembrar, cosechar, cruzar cepas | Ver la salud de una planta de un vistazo; mutaciones más controladas |
| Micología | Tomar muestras, limpiar, cortar nodos | Ver esporas sin lámpara; luego ver la red |
| Mecánica | Construir y reparar componentes | Menos piezas por componente; ver el grafo de una trampa ajena |
| Medicina | Curar heridas y exposición | Diagnóstico anticipado; tratamientos más rápidos |
| Doma | Acercarse, ofrendar, sincronizar | Ver el temperamento antes; margen de sincronía mayor |
| Sigilo | Moverse sin ser detectado | Ver los conos de percepción; agacharse más silencioso |
| Cuerpo a cuerpo | Golpear con herramientas y armas | Derribos más fiables; menos desgaste de herramienta |
| Puntería | Tirachinas, ballesta, armas | Ayuda de puntería mayor; recuperar más munición |
| Exploración | Descubrir lugares, abrir rutas | Ver puntos de interés en el mapa; más carga |
| Comercio | Vender, regatear, cumplir contratos | Ver la demanda; regateo con más margen |

Los colonos tienen el mismo sistema con sus oficios. No hay nivel de personaje global: el jugador es lo que hace.

## Sin misiones: misterios y tablón

No hay misiones escritas. Las razones para salir las generan las necesidades de facciones y colonos; la curiosidad la alimentan unos pocos misterios fijos escondidos en el mundo, sin marcador y sin aviso.

**Lo que empuja al jugador.** El tablón de necesidades, los contratos, un colono mordido, una horda que se ve venir, un explorador bandido rondando, una cosecha que caduca, un tramo de tren a medias. Todo sale de los sistemas.

**Los misterios.** Lugares y objetos que explican el mundo y cambian algo al descubrirse. Se encuentran explorando; nadie los señala. Ejemplos para la primera versión:

- **Por qué el Coro calma a las hordas.** Lo que hacen de verdad en sus ceremonias, y qué pasa si el jugador lo aprende.
- **El observatorio.** Alguien siguió registrando el cielo durante quince años. Sus cuadernos dan la primera lectura real del clima y de las migraciones.
- **El origen.** Pistas repartidas (un laboratorio, un camión, un diario) sobre cómo empezó el hongo. Sin respuesta cerrada; cada pista ajusta la rama de Micología.
- **El tren que sí llegó.** Un convoy detenido con algo dentro que explica por qué la Guardia quiere la línea.
- **Los móviles.** Fotos y mensajes de 2010 en los teléfonos de los vecinos. Lore pequeño y emocional; algunos llevan al dueño, que todavía camina por el pueblo.

**Regla.** Un misterio puede desbloquear tecnología, una ruta o una relación, nunca una cinemática. Y ninguno es necesario para terminar el juego.

## Formas de jugar y finales

Los estilos de juego emergen de lo que el jugador hace; no se eligen en un menú. Los finales son estados del mundo, no cinemáticas.

| Estilo | Cómo se juega | De qué vive |
| --- | --- | --- |
| Proveedor | Alimenta al mundo; todos dependen de él | Poder blando, contratos |
| Comerciante | Rutas, arbitraje entre regiones, información | Diferencias de precio |
| Explorador | Mapa, búnkeres, misterios, semillas raras | Vender datos, rutas y hallazgos |
| Diplomático | Pactos, mediar, unificar | Favores y tributos |
| Fortaleza | Murallas, trampas, proteger a otros a cambio de tributo | Seguridad vendida |
| Científico | Investigar el hongo, cura o simbiosis | Tecnología y medicinas |
| Ermitaño | Huella mínima, sin alianzas; el mundo evoluciona sin él | Autosuficiencia |

**Finales como estados del mundo.** Al tercer año hay una evaluación al estilo del abuelo de Stardew, y después se puede seguir jugando. Estados posibles, que se leen en el mapa y en la Crónica:

- **La República.** Facciones unificadas, tren completo, el micelio en retroceso.
- **La Fortaleza.** El jugador próspero y aislado en un mundo que sigue roto.
- **El Jardín de Esporas.** Convivencia con el hongo; el Coro tenía parte de razón.
- **El Largo Invierno.** Las facciones cayeron, los bandidos mandan, el micelio cubre el valle.
- **La Cosecha.** El valle alimentado y en paz sin que nadie mande sobre nadie.

Ninguno es "el bueno". Cada uno es la consecuencia legible de tres años de decisiones.

## La Crónica

El juego escribe la historia del mundo en frases legibles: "Año 2, otoño: la Guardia tomó el puente del norte tras comprarte el combustible." Hace visible la causalidad, que es lo que suele fallar en los juegos sistémicos.

**Qué registra.** Cambios de territorio, alianzas y rupturas, muertes con nombre, hordas grandes y hacia dónde fueron, cosechas perdidas, rutas abiertas, descubrimientos, y la cadena causal cuando el sistema puede rastrearla ("tras", "porque", "después de que").

**Cómo se lee.** Una entrada al amanecer en el resumen del día, y un libro completo en casa, por estaciones. Se lee bien en el bus, que es donde se juega en móvil.

**Para qué sirve además.** Es la pantalla de final (el estado del mundo contado), es la herramienta de depuración del diseñador (si la Crónica no puede explicar algo, el sistema está mal), y es lo que el jugador le enseña a sus amigos.

## Diseño para móvil

Un día de juego cabe en una sesión de bus, se juega con un pulgar y nunca castiga por no entrar.

- **Orientación.** Horizontal, como Stardew.
- **Controles.** Joystick virtual de un pulgar y un botón de acción contextual; swipe para esquivar; toques rápidos para el agarrón y para el minijuego de vínculo. Las trampas se colocan en rejilla y se cablean tocando.
- **Costes.** Un único chip de coste (icono + tienes/necesitas) en menús, colocación y botón; nunca listas de texto.
- **Sesión.** Un día son 8 a 12 minutos. Autopausa al salir de la app. Guardado al amanecer y guardado rápido al cerrar.
- **Tiempo fuera.** El mundo solo avanza mientras se juega. Opcional: un resumen de "mientras no estabas" con cambios pequeños y nunca una pérdida.
- **Legibilidad.** Pixel art con siluetas claras por tipo de zombie y por facción; capas del mapa que se activan una a una; la Crónica como texto grande.
- **Modelo.** Sin energías, anuncios ni gacha. Pago único o gratis con el código abierto en casa; se decide más adelante.
- **Rendimiento.** La simulación a dos escalas (agentes cerca, densidades lejos) existe también por esto. El número de agentes simultáneos en pantalla es un presupuesto de diseño, no un detalle técnico.

## Alcance inicial: vertical slice

Mundo sistémico más mundo grande es la combinación que más proyectos mata. La primera versión prueba que el núcleo es divertido con el mínimo de contenido; si lo es, escalar es fácil, y si no lo es, ningún tamaño de mapa lo arregla.

**Criterio de éxito.** Tres momentos que tienen que funcionar: decidir si vender el trigo ahora o guardarlo para el invierno; ver venir una horda y desviarla con una trampa que tú diseñaste; defender la granja de noche de cuatro bandidos mientras llegan zombies por el ruido. Si esos tres son tensos y divertidos, el juego existe.

| Sistema | Entra en la slice | Queda fuera |
| --- | --- | --- |
| Mundo | La granja, un pueblo, una región | Tren, regiones extra, misterios salvo uno |
| Ciclo | Día y noche, las cuatro estaciones, lluvia y viento | Nieve, tormentas |
| Zombies | Errantes y Gritones con campos de sonido, olor y luz | Hinchados, Durmientes, migraciones entre regiones |
| Micelio | Esporulación por casilla, nodos, cal y fuego | Red subterránea, cura y simbiosis |
| Granja | Cuatro cultivos, dos mutaciones, caducidad, un procesado (aceite) | Cría selectiva completa, ganado |
| Fauna | Un animal domable (el perro) con el minijuego completo | El resto de especies, cría |
| Combate | Pala, hacha, tirachinas, petardos; derribo y remate; agarrón | Armas de fuego, ballesta, heridas por zona |
| Humanos | Bandidos con moral, rendición, cobertura básica, asalto nocturno | Guerra entre facciones, cazarrecompensas, venganzas |
| Trampas | Placa, cable, fotocélula, temporizador; foso, cuchilla, altavoz, aspersor de cal; cuerda y batería | Lógica, electricidad, ventilador, fuego |
| Construcción | Banco de trabajo (tablas, estacas, bisagras, clavos); casa, vallas, barricadas y portera levantadas en el sitio; chip de coste | Muros de piedra, torres, instalaciones avanzadas |
| Facciones | La Guardia y los Chatarreros simulados: economato, feria itinerante, vales | Comuna, Coro y Biblioteca; alianzas de nivel 3; sucesión |
| Economía | Precios por stock, vales, tablón, un contrato, carretilla | Caravanas, información como mercancía, subastas |
| Colonos | Dos colonos con oficio, necesidades y opinión | Reclutamiento amplio, vínculos externos |
| Investigación | Una rama corta (Mecanismos) con los tres insumos | El resto, bifurcaciones |
| Crónica | Entradas diarias de los sistemas que entran | Cadenas causales largas |

**Orden de construcción sugerido.** Primero el loop diario con granja y caducidad; luego los campos de estímulos y los zombies; después trampas y automatización; después los bandidos; al final la economía con dos facciones. Cada paso se prueba solo antes de añadir el siguiente.

## Decisiones pendientes

Lo que falta por decidir antes de la parte técnica, para iterar con el jugador objetivo.

- [x] **Título.** Barbecho, confirmado como título de trabajo.
- [ ] **Lugar concreto.** Mediterráneo es la dirección; falta elegir si es una región reconocible o un valle inventado con sabor local.
- [ ] **El personaje.** Quién es el jugador y por qué hereda la granja (el guiño a Stardew es el abuelo que la fortificó).
- [x] **Pérdida permanente por defecto.** Confirmado: activada por defecto, con modo suave en opciones.
- [x] **Las dos facciones de la slice.** Confirmado: la Guardia (conflicto, rutas, economato) y los Chatarreros (mercado, vales, feria itinerante). Queda para la siguiente fase la Comuna (enseña y da cozy).
- [ ] **Primer misterio de la slice.** Propuesta: los móviles de los vecinos, porque usa sistemas que ya entran.
- [ ] **Ventana de tiempo fuera de la app.** Solo mientras se juega, o con resumen de "mientras no estabas".
- [ ] **Modelo de distribución.** Pago único, gratis, o solo para casa.
- [ ] **Parte técnica.** Resuelta: TypeScript, Phaser y Capacitor con la sim en un worker. Detalle en la pestaña Técnica.

La especificación técnica (stack, arquitectura, testing, flujo con Claude Code) está en `docs/tecnica.md`.
