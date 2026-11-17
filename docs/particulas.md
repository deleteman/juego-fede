# Diccionario de partículas (Kenney Particle Pack 1.1)

Texturas en `packages/game/public/assets/kenney-particles/<nombre>.png`. Licencia CC0 (`License.txt`).
96 PNG blancos sobre transparente, reducidos de 512 a **64×64**. Se tiñen con `setTint` y se escalan a 8–48 px.

**Antes de crear un efecto diegético, busca aquí una textura.** Solo dibuja la forma a mano (Graphics) si ninguna sirve.

## Cómo se comportan
- Alfa suave y graduada, casi sin píxeles opacos. Teñidas quedan apagadas: usa mezcla aditiva (fuego, destellos) o sube el alfa. Muy tenues: `circle_04`, `star_03`, `smoke_*`.
- Están centradas, pero la forma solo ocupa del 50 al 80 % del lienzo (`trace_*` y `flame_05/06`, del 20 al 40 % del ancho). Escala según la forma, no según los 64 px.
- Las de `*_rotated` son las mismas giradas 90° (apuntan a la derecha) y van pegadas al borde izquierdo (x=0). Fija el origen en consecuencia.
- A ~16 px se leen bien los anillos, discos, estrellas, medialunas y llamas sólidas. Las texturas ruidosas (`dirt_*`, `fire_*`, `smoke_01–03`, `spark_*`) quedan como una mancha moteada: úsalas grandes o en cantidad.

## Por efecto del juego
| Efecto | Texturas | Nota |
| --- | --- | --- |
| Gota, espora, grano de cal, brasa (punto genérico) | `circle_05`, `star_05`, `magic_05` | Discos suaves; aguantan a cualquier tamaño |
| Onda en charco | `circle_02` (+ `circle_04` como eco) | Anillo fino nítido |
| Onda de sonido, silbido | `circle_02`, `circle_01`, `twirl_02` | `circle_03` si es fuerte |
| Onda expansiva de petardo | `circle_03`, `smoke_10` | Con un destello encima |
| Destello de petardo, bengala | `star_09`, `magic_03`, `scorch_02`, `muzzle_02–04` | Aditivo |
| Chispa al golpear | `star_07`, `star_08`, `star_06` | Pequeñas y cortas |
| Arco de pala | `slash_01`, `slash_02`, `twirl_01` | Medialuna suave |
| Tajo de hacha | `slash_03`, `slash_04` | Medialuna brillante |
| Marca de arañazo o golpe | `scratch_01` | Tres trazos diagonales |
| Polvo al derribar o al caer | `smoke_07`, `dirt_03`, `smoke_10` (anillo al tocar suelo) | |
| Terrones al labrar o cavar | `dirt_01`, `dirt_02` | En cantidad; sueltas se ven como motas |
| Polvo de pisada | `smoke_03`, `circle_05` | |
| Nube de cal | `smoke_04`, `smoke_07`, `smoke_02` | Teñir blanco hueso |
| Humo que sube, vapor | `smoke_06`, `smoke_05`, `trace_04`, `trace_05` | |
| Columna de humo | `smoke_08`, `smoke_04` | |
| Llama de hoguera, antorcha | `flame_05`, `flame_06` (`*_rotated` con viento) | Sólidas, se leen pequeñas |
| Parpadeo y calor del fuego | `flame_01–04`, `fire_01`, `fire_02` | Grandes y tenues |
| Chamuscado o ceniza en el suelo | `scorch_01`, `scorch_03` | Como marca, no como partícula |
| Chorro o salpicón | `muzzle_01`, `muzzle_03`, `*_rotated` en horizontal | |
| Estela de tirachinas | `trace_01/03/06_rotated` | Horizontales; rotar con la dirección |
| Gota de lluvia | `trace_06`, `trace_07`, `trace_01` | |
| Ráfaga de viento | `twirl_01`, `trace_02_rotated`, `trace_04_rotated` | |
| Luz de linterna, de lámpara, resplandor del fuego | `light_01`, `light_03`, `light_02` (irregular, parpadeo) | |
| Luz de ventana en el suelo | `window_01`, `window_02` | `window_03/04` solo para persianas o celosías |
| Brillo de objeto o hallazgo | `star_01`, `star_02`, `star_04`, `flare_01` | |
| Regalo o cuidado (vínculo) | `symbol_01` (corazón) | Con moderación: es un emote |
| Rayo de tormenta | `spark_05` (`_rotated` en horizontal) | Pierde detalle pequeño |

## Evitar
`magic_01`, `magic_02` (parecen magia), `spark_01–04` y `spark_06` (eléctricas; no encajan con el tono), `symbol_02`, `star_03` (casi invisible). `spark_07` solo para una grieta en el suelo.

## Familias
`circle_01–05` · `dirt_01–03` · `fire_01–02` · `flame_01–06` · `flare_01` · `light_01–03` · `magic_01–05` · `muzzle_01–05` · `scorch_01–03` · `scratch_01` · `slash_01–04` · `smoke_01–10` · `spark_01–07` · `star_01–09` · `symbol_01–02` · `trace_01–07` · `twirl_01–03` · `window_01–04` · rotadas: `flame_05/06`, `muzzle_01–05`, `spark_05/06`, `trace_01–07` con sufijo `_rotated`.
