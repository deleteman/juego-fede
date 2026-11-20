#!/usr/bin/env python3
# Genera game/public/assets/craftpix-home/ruin.png: piezas de muro de Craftpix con los bordes rotos para la ruina
# de la casa. Parte de las hojas originales (walls_floor y house_details) y, por pieza, muerde el borde de arriba
# y/o los lados con un perfil dentado determinista, pinta el contorno nuevo con el color de contorno de la propia
# pieza, oscurece la fila de debajo del corte y añade alguna grieta. Mismo resultado en cada ejecución.
# Requiere Python 3 con Pillow. Uso: python3 packages/tools/src/gen-ruin-tiles.py
# Índices de la hoja: ver PIECES (fila*8 + columna) y docs/tilesets/craftpix-home.md §1.10.
import os
import random

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'game', 'public', 'assets', 'craftpix-home')
SHEETS = {'w': ('walls_floor.png', 11), 'h': ('house_details.png', 10)}
COLS = 8
# Piezas de la parte alta del arco (house_details): corte superficial.
ARCH = (131, 132)
T = 16

# (hoja, índice, bordes rotos: T arriba, L izquierda, R derecha, semilla). El orden fija el índice en ruin.png.
PIECES = [
    # fila 0: muro del fondo (kit interior), cara alta rota arriba y en las esquinas; zócalo roto arriba
    ('w', 34, 'T', 1), ('w', 100, 'T', 2), ('w', 101, 'T', 3), ('w', 34, 'TR', 4),
    ('w', 34, 'TL', 5), ('w', 100, 'TR', 6), ('w', 101, 'TL', 7), ('w', 45, 'T', 8),
    # fila 1: zócalo del fondo roto de lado o arriba; cara alta rota de lado
    ('w', 45, 'R', 9), ('w', 45, 'L', 10), ('w', 111, 'T', 11), ('w', 112, 'T', 12),
    ('w', 45, 'TR', 13), ('w', 45, 'TL', 14), ('w', 34, 'R', 15), ('w', 34, 'L', 16),
    # fila 2: fachada, fila de abajo (con zócalo crema) rota arriba o de lado
    ('h', 52, 'T', 17), ('h', 53, 'T', 18), ('h', 54, 'T', 19), ('h', 55, 'T', 20),
    ('h', 51, 'T', 21), ('h', 58, 'T', 22), ('h', 52, 'R', 23), ('h', 54, 'L', 24),
    # fila 3: fachada, fila de arriba (viga) rota; y la parte alta del arco, rota
    ('h', 42, 'T', 25), ('h', 43, 'T', 26), ('h', 44, 'T', 27), ('h', 45, 'T', 28),
    ('h', 42, 'TR', 29), ('h', 44, 'TL', 30), ('h', 131, 'T', 31), ('h', 132, 'T', 32),
]


def load(sheet, index):
    name, cols = SHEETS[sheet]
    img = Image.open(os.path.join(ROOT, name)).convert('RGBA')
    x, y = (index % cols) * T, (index // cols) * T
    return img.crop((x, y, x + T, y + T))


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def profile(rng, lo, hi):
    """Perfil en escalones de bloque: tramos de 2–6 px a una altura, saltos de 2–4 px, como se parte la piedra."""
    out, v = [], rng.randrange(lo, hi + 1)
    while len(out) < T:
        out += [v] * rng.randint(2, 6)
        step = rng.choice((-4, -3, -2, 2, 3, 4))
        v = v + step if lo <= v + step <= hi else v - step
        v = max(lo, min(hi, v))
    return out[:T]


def outline_of(colors):
    """El gris de contorno del propio tile: el más oscuro que no sea casi negro (el pack no contornea en negro)."""
    dark = sorted(colors, key=lum)
    for c in dark:
        if lum(c) > 30:
            return c
    return dark[-1]


def broken(tile, edges, seed, arch=False):
    rng = random.Random(seed)
    src = tile.load()
    opaque = [[src[x, y][3] > 0 for x in range(T)] for y in range(T)]
    colors = [src[x, y] for y in range(T) for x in range(T) if src[x, y][3] > 0]
    if not colors:
        return tile
    outline = outline_of(colors)
    keep = [[opaque[y][x] for x in range(T)] for y in range(T)]
    if 'T' in edges:
        # El arco solo pierde la piedra de encima: un corte hondo se comería la curva del hueco.
        top = profile(rng, 1, 3) if arch else profile(rng, 2, 7)
        for x in range(T):
            for y in range(top[x]):
                keep[y][x] = False
    if 'L' in edges:
        side = profile(rng, 2, 6)
        for y in range(T):
            for x in range(side[y]):
                keep[y][x] = False
    if 'R' in edges:
        side = profile(rng, 2, 6)
        for y in range(T):
            for x in range(T - side[y], T):
                keep[y][x] = False
    # Sin píxeles sueltos: fuera lo que se queda con menos de dos vecinos de piedra.
    changed = True
    while changed:
        changed = False
        for y in range(T):
            for x in range(T):
                if not keep[y][x]:
                    continue
                n = sum(1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                        if 0 <= x + dx < T and 0 <= y + dy < T and keep[y + dy][x + dx])
                if n < 2:
                    keep[y][x] = False
                    changed = True
    out = Image.new('RGBA', (T, T))
    dst = out.load()

    def cut(x, y):
        """true si (x, y) era piedra y el corte la quitó."""
        return 0 <= x < T and 0 <= y < T and opaque[y][x] and not keep[y][x]

    for y in range(T):
        for x in range(T):
            if keep[y][x]:
                dst[x, y] = outline if (cut(x, y - 1) or cut(x - 1, y) or cut(x + 1, y)) else src[x, y]
    return out


def main():
    rows = (len(PIECES) + COLS - 1) // COLS
    sheet = Image.new('RGBA', (COLS * T, rows * T))
    for k, (s, idx, edges, seed) in enumerate(PIECES):
        sheet.paste(broken(load(s, idx), edges, seed, s == 'h' and idx in ARCH), ((k % COLS) * T, (k // COLS) * T))
    path = os.path.join(ROOT, 'ruin.png')
    sheet.save(path)
    print(f'{path}: {len(PIECES)} piezas, {COLS}×{rows}')


if __name__ == '__main__':
    main()
