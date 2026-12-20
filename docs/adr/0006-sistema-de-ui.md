# 0006 — Sistema de UI por componentes: tema, layout puro, kit y zonas

Fecha: 2026-12-20 · Estado: aceptada

## Contexto

Cada vista de `packages/game/src/ui` decide por su cuenta posición (X/Y fijas), fondo (rectángulos sueltos), profundidad (1, 2, 15, 20…), fuente (monospace del navegador a 6, 8 o 9 px) y colores. Nadie comprueba que una vista no pise a otra: en la ficha del modo montar los chips de coste se colocan desde la derecha sin reservar sitio al título, y «Placa de presión» queda debajo de ellos. El coste sale dos veces (ficha y chip del fantasma) y «20/1» (tienes/necesitas) se lee como fracción. Añadir efectos o pantallas nuevas sobre esto es inmanejable. Restricciones: sin dependencias nuevas, sin objetos por frame, píxeles enteros en la RenderTexture de 480×270, móvil con notch.

## Decisión

Una UI en cinco capas dentro de `packages/game/src/ui/kit/`, donde ninguna vista escribe un color, un tamaño, una profundidad ni una coordenada absoluta.

**1. Tema (`ui/kit/theme.ts`).** Única fuente de estilo:
- Paleta con nombre (fondo oscuro, papel, texto, nota, aviso, falta, borde).
- Espaciados de 2, 4 y 6 px; dos tamaños de texto (cuerpo y título).
- Tabla única de capas: mundo-UI < HUD < paneles < modal < aviso < debug.
- Tabla de efectos (duración y curva por nombre).

**2. Fuente bitmap.** Una sola fuente pixel con `RetroFont`/`BitmapText` de Phaser (sin dependencias), métricas enteras, acentos y ñ. Si en los packs de assets de Fernando hay una válida, se usa esa. Si no, la hoja de 5×7 la genera un script de `packages/tools`, que queda en el repo.

**3. Layout puro (`ui/kit/layout.ts`), sin Phaser:**
- Cajas en fila o columna con relleno, hueco, ancho fijo, mínimo o «el resto», y alineación.
- Dos pasadas (medir y colocar) y salida en píxeles enteros.
- Un texto que no cabe salta de línea o se corta con «…»; nunca se sale de su caja.
- Recalcula solo cuando algo cambia (bandera sucia). En cada frame no se crea ningún objeto.
- Tests con vitest: los hermanos no se solapan, todo queda dentro del padre y las coordenadas son enteras.

**4. Primitivas y componentes:**
- **Primitivas:** `Panel` (9-slice, un solo marco para todo el juego, en variante oscura y papel), `Label`, `Icon` e `IconLabel`.
- **Componentes:** `Chip` (el de coste es un caso de este), `Button` (de icono y con texto), `Slot` (la mochila), `Card` (ficha o tooltip), `ListRow` (recetas), `Strip` (franja con desplazamiento) y `Toast` (el feed).
- **Estados comunes:** normal, pulsado, apagado, elegido y falta. Los aplica el tema.
- **Pools:** cada componente vive en un pool; se muestra y se oculta, nunca se crea al vuelo.
- Los modelos puros que ya existen (`card-model`, `menu-model`, `cost`, `backpack-slots`…) se quedan; solo cambian las vistas.

**5. Pantalla, zonas y toques:**
- **Zonas con nombre:** un gestor reparte la pantalla: HUD a la derecha, ficha arriba a la izquierda, franja abajo, joystick abajo a la izquierda y márgenes seguros para el notch. Cada panel pide una zona, no una X/Y. Un test comprueba que las zonas no se pisan.
- **UI anclada al mundo** (chip sobre el fantasma, etiquetas de piezas): se convierte por la cámara y se redondea a píxel entero.
- **Un enrutador de toques** en la escena de UI decide de quién es cada toque (modal > panel > modo montar > joystick) con las cajas del layout. Sustituye a la lógica ad hoc del modo montar; un agarrón sigue forcejeando con cualquier toque.

**Efectos.** Un catálogo corto en el tema: aparecer, pulso, temblor cuando algo no alcanza y fundido. Los tweens salen de un pool y se piden por nombre (`fx(target, 'appear')`). La UI tiene pocos efectos: el feedback fuerte sigue en el mundo (pilar 4), y la UI como mucho señala el sitio.

**Coste.** El chip muestra solo lo que hace falta («🪵 1»), en el color de texto si alcanza y en el de falta si no; lo que se tiene se ve en la mochila. La ficha de una pieza no repite el coste: lo lleva el chip sobre el fantasma.

**Textos.** `content:check` mide los textos de UI con las métricas de la fuente y falla si un nombre no cabe en el ancho de su componente.

**Revisión visual.** La galería `?ui=gallery` pinta cada componente en todos sus estados, con textos largos reales. Playwright saca las capturas y un subagente las revisa (solapes, cortes, píxeles a medias) antes de enseñárselas a Fernando.

## Alternativas descartadas

- **rexUI u otra librería de UI para Phaser:** es una dependencia nueva, trae mucho más de lo que hace falta y no garantiza píxeles enteros ni los pools sin objetos por frame.
- **DOM/HTML encima del canvas:** rompe el escalado nearest de la RenderTexture, mezcla dos sistemas de input y complica Capacitor.
- **Arreglar cada vista por separado:** es lo que hay ahora; cada arreglo es local y el siguiente panel vuelve a solaparse.
- **Fuente del sistema (monospace):** emborrona a 8 px, varía entre dispositivos y da glifos ambiguos («3» parece «J»).

## Consecuencias

- Se gana un único criterio visual, tests de solapes sin abrir el juego y efectos que se añaden en un solo sitio.
- Se paga una migración de todas las vistas de `ui/` (HUD, mochila, menús de estaciones, botones, feed y modo montar) antes de seguir con 3.3b.
- A vigilar: que el layout no se recalcule por frame (debe aparecer en `bench:alloc`), que el enrutador de toques no robe toques al joystick fuera de los paneles, y que la fuente cubra todos los caracteres de content (`content:check`).
