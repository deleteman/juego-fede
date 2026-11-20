# Diccionario de tiles — Craftpix "Main Characters Home" (free)

Ruta: `packages/game/public/assets/craftpix-net-654184-main-characters-home-free-top-down-pixel-art-asset/`.
Usar **siempre `Tiled_files/*.png`** (coinciden con `Exterior.tmx` e `Interior1.tmx`). `PNG/` tiene recortes más
ajustados de `exterior.png` (240×800 frente a 272×912), `walls_floor.png` (144×176 frente a 176×256) e
`Interior.png` (192×400 frente a 224×432): los índices **no** coinciden. El resto de las hojas miden lo mismo en las dos carpetas.

Convención: `hoja:índice`, índice base 0 = `fila*cols + col`. Tiles de 16 px sin margen ni separación; todo
está alineado limpio a la rejilla de 16 (los objetos sueltos traen aire transparente dentro de su caja).
Volteo en Tiled: bits 0xE0000000 (solo los usan pájaros y algún objeto; la casa no).

| Hoja | Tamaño | Cols | Alias aquí |
|---|---|---|---|
| exterior.png | 272×912 | 17 | `e` |
| house_details.png | 160×272 | 10 | `h` |
| Doors_windows_animation.png | 272×192 | 17 | `D` |
| Smoke_animation.png | 288×48 | 18 | `S` |
| walls_floor.png | 176×256 | 11 | `w` |
| Interior.png | 224×432 | 14 | `I` |
| ground_grass_details.png | 336×288 | 21 | `g` |
| Trees_animation.png | 576×1040 | 36 | `T` |
| cat_animation.png | 96×576 | 6 | — |
| bird_jump / bird_fly | 640×96 / 432×1024 | 40 / 27 | — |

## Licencia (lo verificable)
No hay archivo de licencia en el pack: solo `Free Assets Craftpix!.url` (→ craftpix.net/freebies) y un COUPON
(sin leer). La licencia de freebies de Craftpix (no verificada aquí; consultar la web antes de publicar)
permite usarlos en juegos comerciales y modificarlos, y prohíbe redistribuir o revender los assets como tales.
Como el repo los sirve en `public/`, conviene confirmarlo antes de hacer el repo o el APK públicos.

## Estilo frente a Kenney Tiny Town
- Mucho más detalle y sombreado: contorno oscuro, paleta saturada (teja roja #a33/granate, piedra gris azulada,
  enlucido crema, madera parda) y hierba verde media. Tiny Town es plano, sin contorno y casi sin rampas de color:
  mezclarlos en la misma escena chirría; usar uno u otro por capa (p. ej. Craftpix para casa/props, no para el suelo de Tiny Town).
- Perspectiva 3/4 cenital de RPG: fachada frontal visible y tejado muy alto. **La casa ocupa mucho más alto que su
  planta**: la casa de muestra tiene 8 tiles de ancho, 2 filas de muro y 6 filas de tejado/gablete/chimenea encima
  (más 1–2 de humo). En Tiny Town el tejado ocupa 1–2 filas.
- No es un kit modular de casas: la casa grande es una pieza precompuesta. Sí hay piezas de muro con extremo
  izquierdo/derecho, puertas y ventanas que van solapadas a medio tile (+8 px) y un kit modular de muros interiores.

## 1. Casa por etapas (prioridad)

### 1.1 Ruina / escombro
No hay muros rotos ni ruinas. Lo más cercano:
| Índice | Qué es |
|---|---|
| e518 (30,8) 2×2 | montoncito de piedras pardas (escombro) |
| e514 (30,4) 2×2 · e516 (30,6) 2×2 | grupo de rocas / roca suelta con hierba |
| e525 · e537 · e538 · e539 · e542 | guijarros sueltos de 1 tile |
| e545…e557 (fila 32, de 2 en 2) 2×2 | rocas pequeñas con mata de hierba (7 variantes) |
| e720 (42,6) 3×2 | tronco caído |
| h131,h132 / h141,h142 2×2 | **arco de piedra abierto, sin puerta** (hueco oscuro): sirve de puerta "rota" |
| h51 · h58 sueltos | trozos de zócalo de muro (ver 1.3) dejados como restos |

### 1.2 Suelo / cimiento
No hay tablones de exterior. Opciones:
| Índice | Qué es |
|---|---|
| e133 | losa beige llena (relleno) |
| e115 e116 e117 / e132 · e134 / e149 e150 e151 | **anillo de borde de las losas**: 9-slice desplazado; el borde solo entra 4–5 px en el tile vecino, así que el anillo va **fuera** de la planta (la casa de muestra lo usa en la capa `Plates`) |
| e113 e114 / e130 e131 / e147 e148 | esquinas interiores de las losas |
| w103 | suelo interior pardo de tablones/losas (relleno), variantes w104 w105 w106 w116 |
| e213 e214 e215 e216 | empedrado lleno (4 variantes), patio de la casa de muestra |

### 1.3 Muros (fachada de piedra)
De `house_details` (fila 4 = muro con viga y canecillos arriba; fila 5 = muro con zócalo crema abajo):
| Índice | Qué es |
|---|---|
| h41 | muro superior, extremo **izquierdo** (con canto) |
| h42 h43 h44 h45 | muro superior, centro (variantes de piedra) |
| h48 | muro superior, extremo **derecho** |
| h51 | muro inferior + zócalo, extremo izquierdo |
| h52 h53 h54 h55 | muro inferior + zócalo, centro |
| h58 | muro inferior + zócalo, extremo derecho |
| h46 h47 / h56 h57 | muro con la puerta de arco ya pintada (2×2) |
| h1…h38 (filas 0–3, cols 1–8) | muro alto oculto + gablete crema triangular de la casa grande (solo sirve para ella) |

Muros "vistos desde arriba" (sin tejado, para la etapa de solo paredes) → kit interior `walls_floor`, ver §3.

### 1.4 Puertas — `Doors_windows_animation` (17 cols)
Cada puerta es 2×2 y va **centrada en la junta de dos tiles** (en una casa de 3 de ancho: dibujarla con +8 px en x).
Las piezas incluyen la piedra de alrededor y el zócalo, así que tapan bien el muro de debajo.
| Índice (frame 0) | Qué es |
|---|---|
| D0 D1 / D17 D18 | puerta de arco de madera, cerrada (la de la fachada exterior) |
| D2 D3 / D19 D20 | variante (la usa `Interior1.tmx` para la puerta interior) |
| D4 D5 / D21 D22 | tercera variante |
Animación (en el .tmx, 600 ms por frame): frame k = índice + 34·k, k = 0…5 (filas 0–1, 2–3, … 10–11).
Secuencia: 0 cerrada · 1 entreabierta · 2–3 abierta (hueco oscuro) · 4–5 cerrándose. Abierta del todo: D68 D69 / D85 D86.

### 1.5 Ventanas — `Doors_windows_animation`
Ventanas de ~12 px, también a caballo entre dos tiles; 2×2 (la fila de abajo trae el alféizar).
| Índice (frame 0) | Qué es |
|---|---|
| D6 D7 / D23 D24 · D8 D9 / D25 D26 · D10 D11 / D27 D28 | ventana de marco pardo para muro de piedra; tres desfases horizontales para repartir 3 ventanas en la fachada |
| D12 D13 D14 / D29 D30 D31 | dos ventanas de marco claro para el gablete crema (comparten el tile central D13/D30) |
| D15 D16 / D32 D33 | ventana de muro interior (`Interior1.tmx`) |
Animación igual que las puertas (+34·k): cristal cerrado → postigos/hojas abriéndose → hueco oscuro → cierre.
**No hay ventana iluminada.** Ventanas estáticas sin animar: h133 h134 / h143 h144 (2×2), h135, h137/h138 (gris), h151 h152 / h161 h162 (marco claro).

### 1.6 Tejado
El de la casa grande es un 10×7 único (`house_details` filas 6–12, h60…h129): faldón izquierdo, cumbrera
vertical h64 h74 h84 h94 y faldón derecho que se alarga hacia el fondo. No hay piezas izquierda/centro/derecha
pensadas para tejados pequeños. Composición probada que queda bien para 3 de ancho (faldón derecho + su espejo):
| Fila | Izq. | Centro | Der. | Qué es |
|---|---|---|---|---|
| alero alto | h87 (flipX) | h87 | h88 | remate superior con pico |
| relleno | h97 (flipX) | h97 | h98 | teja con canto derecho (h98) |
| relleno extra | h107 (flipX) | h107 | h108 | (opcional, tejado de 4 filas) |
| alero bajo | h117 (flipX) | h117 | h118 | alero con canto inferior |
Con 2 filas (h87/h117) también se lee bien. Va **encima** de las filas de muro, sin solaparlas (probado: solapar
6–16 px tapa la puerta). Otras piezas: h91 h101 h111 = canto izquierdo del faldón frontal; h128 = punta del alero
derecho; h63 h73 h83 h93 / h65 h75 h85 h95 = faldones junto a la cumbrera.

### 1.7 Chimenea y humo
| Índice | Qué es |
|---|---|
| h72 · e37 | remate de chimenea de piedra (estático) |
| h82 · e54 | cuerpo de chimenea (trae teja de fondo abajo a la izquierda) |
| h92 | base de la chimenea fundida con el faldón |
| S37 | remate de chimenea animado (frame 0) |
`Smoke_animation` = 6 frames de un bloque 3×3; el frame f empieza en la columna 3f:
fila 0 = S(0+3f) S(1+3f) S(2+3f) (voluta alta), fila 1 = S(18+3f) S(19+3f) S(20+3f), fila 2 = S(36+3f) vacío,
S(37+3f) chimenea con bocanada, S(38+3f) trocito de teja del tejado grande (no usar en tejados pequeños).
Animación del .tmx: 150 ms por frame. El humo sube por la columna central y deriva a la izquierda.

### 1.8 Casa de muestra (`Exterior.tmx`, coordenadas de mapa)
Capa `House_wall` (x −9…−2, y −3…2); las filas −3…0 quedan tapadas por el tejado:
```
y-3  h1  h2  h3  h4  h5  h6  h7  h8
y-2  h11 h12 h13 h14 h15 h16 h17 h18
y-1  h21 h22 h23 h24 h25 h26 h27 h28
y 0  h31 h32 h33 h34 h35 h36 h37 h38
y 1  h41 h42 h43 h44 h45 D0  D1  h48
y 2  h51 h52 h53 h54 h55 D17 D18 h58
```
`windows1`: D6 D7 D8 D9 en y1 (x −9…−6) y D23…D26 en y2; ventanas del gablete D12 D13 D14 / D29 D30 D31 en
y −1…0 (x −7…−5); h155 h156 en y3. `windows2`: D10 D11 / D27 D28 en (x −6…−5, y 1…2).
`House_roof` (x −10…−1, y −6…1): fila −6 = S0 S1 S2 en x −9…−7; filas −5/−4 = h60 S18 S19 S20 h64…h69 /
h70 S36 S37 S38 h74…h79; filas −3…1 = h80…h89, h90…h99, h100…h109, h110…h119, h120…h129.
Total: planta de 8×2 (muro visible), 9 filas de alto con humo. `Plates` pone el anillo de losas debajo
(x −10…−1, y −1…4) y `Fence` un cercado 14×9 alrededor.
Versión precompuesta en una sola hoja: e18 (1,1), caja 10×8 (muros e121…e128 / e138…e145, chimenea e37/e54).

### 1.9 Mapeo propuesto a planta 3×2 con origen (1,4)
Planta = las dos filas de muro (x 1…3, y 4…5); el tejado sobresale por arriba y no ocupa planta.
```
y-1..0 humo  S18+3f / S19+3f (x 2..3), S1+3f (x 3)   ← fuera de mapa si y<0: recortar
y0  chimenea S37+3f en x3                            (+ h82 en x3,y1 sobre el tejado)
y1  h87x h87  h88
y2  h97x h97  h98
y3  h117x h117 h118
y4  h41  h42  h48    + puerta D0 D1 / D17 D18 a +8 px desde x1 (o ventana D6 D7 / D23 D24)
y5  h51  h52  h58
```
Etapas: ruina = h51 + h58 + e518/guijarros · cimiento = e133 ×6 con anillo e115…e151 alrededor ·
paredes = filas y4–y5 + arco abierto h131 h132 / h141 h142 a +8 px · casa = + tejado + puerta + chimenea.
Con tejado de 2 filas (y2 h87…, y3 h117…) la chimenea queda en y1 y el humo en y0.

### 1.10 Piezas rotas propias (`craftpix-ruin`, `craftpix-home/ruin.png`, 8 cols)
No vienen del pack: las genera `packages/tools/src/gen-ruin-tiles.py` (Python 3 + Pillow) a partir de las
originales, con cortes en escalones de bloque y el contorno gris del propio tile. Índice = posición en `PIECES`
(base 0). Filas 0–1: muro del fondo del kit interior (w34 w100 w101 cara alta, w45 w111 w112 zócalo) roto arriba (T)
o de lado (L/R); fila 2: fachada baja h51–h58 rota; fila 3: fachada alta h42–h45 rota y la parte alta del arco
h131 h132 con corte superficial. Para cambiar una pieza, editar `PIECES` y volver a generar.

## 2. Exterior (secundario)
**Valla** (exterior): e45 e46 e47 esquina sup. izq./tramo/esquina sup. der.; e62 / e64 lados; e79 e80 e81 abajo.
e31 e32 postes de entrada abierta; puerta de valla 2×4 en e31 (1,14) (e48 e49, e65 e66, e82 e83).
**Caminos**: empedrado de bordes redondeados e171 (10,1) 3×3 con esquinas interiores e174 4×3; camino horizontal
e179…e182 (arriba) / e196…e199 (abajo); vertical e184 e185 / e201 e202 / e218 e219; laterales e188 / e190;
cruces e206 e207 e208 e209; relleno e213…e216.
**Hierba / tierra**: e308 hierba llena (e257 variante); e359 tierra llena; borde de hierba sobre tierra:
e290 e291 e292 e299 e300 (borde superior), e324 e325 e326 e316 e317 (inferior), e295 e307 e309 (lados),
e293 e294 e310 e311 (esquinas). Manchas de hierba 3×3: e239 y e290 (con piezas 2×2 y 3×2 al lado); charcos de tierra e341 3×3, e344 2×2 anillo, e346 3×2, e350 2×2.
`ground_grass_details` (21 cols, se carga dos veces en el .tmx con firstgid 1 y 379): filas 0–7 = manchas de tierra
sobre hierba (1–2 tiles, p. ej. g35 g36, g134 g135 / g155 g156); filas 9–17 = matas y brotes de hierba de 1 tile.
**Rocas**: e749 / e817 4×4 peñas grandes; e753 / e821 3×3 rocas altas; e756 / e824 3×3 medianas;
e874 e876 2×3 rocas azuladas; e885 e887 e889 e895 2×2 grises; ver §1.1 para las pequeñas.
**Tocones / madera**: e846 3×3 tocón grande, e861 2×2, e811 2×2, e813 2×2 tronco roto, e720 3×2 tronco caído,
e673 2×2 barril/tocón de pie.
**Props**: pozo 3×3 en e579 y e582 (e582 e583 e584 / e599 e600 e601 / e616 e617); cajas apiladas e585 3×3
(e586, e603, e620); espantapájaros con calabaza e630 4×4; setas e634 2×3 grande, e636, e671, e684, e686, e707
(2×2); flores y hierbajos de 1 tile e919…e950 (e897 flor roja).
**Árboles estáticos**: e250 4×7 alto; e392 / e417 frutales 4×5 / 4×4; e396 4×5 grande; e588 6×5 copa oscura;
e726 4×5 arbusto grande; arbustos e371 2×3, e386 2×2, e421 e472 3×3, e480 e484 2×2, e477 e478 e479 1×1.

## 3. Interior (secundario)
**`walls_floor`** (11 cols), referencia `Interior1.tmx`: w12 negro de relleno; remate crema de muro w14/w17 (izq.)
w23 (centro) w15 (der.); cara de piedra alta w25/w19 · w34 w100 w101 · w26; baja con zócalo w36/w30 · w45 w111
w112 · w37; variantes w67 w68 / w78 w79; tabique visto desde arriba w11 / w13 con base w47 w1 w48; arcos w70 w71 /
w81 w82, hueco oscuro w72 w73 / w83 w84, puerta de arco w74 w75 / w85 w86; marco exterior w133 w134 w135 / w144 ·
w146 / w155 w156 w157, esquinas interiores w136 w137 / w147 w148, salida w139 w140 w141 / w150 w151 w152;
ventanita w107 w108 / w118 w119; suelo w103 (+ w104 w105 w106 w116).
**`Interior`** (14 cols, cajas desde la esquina sup. izq.): escalera I15 3×5; cama I18 2×3 (el .tmx usa I18 I19 /
I32 I33); armario I20 2×2; mesilla I22 2×2; barril I24 2×2 y I52 2×2; caja I26 1×2; mesa con pociones I48 2×3;
mesa I50 2×3; silla/caja I60 2×2; despensa con verduras I85 4×4; estantería vacía I89 3×4; aparador I92 3×3;
librería I95 2×3; sofá azul I141 2×3; sillas I143, I176, I204; armero I145 3×3; mesa redonda con sillas I135 3×4;
mesa larga I183 3×3; alfombra redonda azul I225 7×6; alfombra roja I232 5×5 y su tira I295 8×2 / I303 4×2;
cacharros de 1–2 tiles I323…I362 (flores, ollas, sacos, ajos, pociones), espadas I351 3×1 e I354 2×1.

## 4. Animados
- **Árboles** (`Trees_animation`, 36 cols): el frame 0 son las filas 0–4; cada frame suma 180 (5 filas), 13 frames;
  la secuencia del .tmx (24 pasos de 150 ms) se queda quieta y luego se balancea. Árboles: T0 4×5, T12 4×5 frutal,
  T22 6×5, T28 4×5, T40 4×4, T52 4×4 frutal, T80 3×3, T92 2×3, T104 4×3.
- **Gato** (6 cols): sprite 2×2; las cols 0–1, 2–3 y 4–5 son tres copias iguales; frame k = +12·k (2 filas), 18 frames:
  asoma de la hierba, salta y desaparece (el último frame está vacío). 150 ms.
- **Pájaro saltando** (40 cols): tres pájaros 2×2 en las filas 0–1, 2–3 y 4–5; frame = +2 columnas (20 frames).
- **Pájaro volando** (27 cols): bloque 9×4 (tres copias en horizontal); frame = +108 (4 filas), 16 frames; cruza la escena.
