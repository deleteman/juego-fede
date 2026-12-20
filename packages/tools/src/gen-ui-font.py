#!/usr/bin/env python3
# Genera la fuente pixel de la UI (ADR 0006): game/public/assets/ui-font/ui-font{,-bold}.png + .xml (BMFont, lo lee
# `load.bitmapFont` de Phaser) y game/src/ui/kit/font-metrics.ts (avances por carácter, para medir sin Phaser).
# Glifos de 5×7 de proporción variable, con acentos, ü, ñ, ¿¡, «» y …; el «3» lleva curva arriba para no leerse «J».
# Celda de 12 filas: 0–1 acento de mayúscula, 2 libre, 3–9 caja (mayúscula de 7, minúscula de x-altura 5), 10–11
# descendente. Todo acento deja una fila libre sobre su letra.
# Requiere Python 3 con Pillow. Uso: python3 packages/tools/src/gen-ui-font.py
import json
import os
import subprocess

from PIL import Image

HERE = os.path.dirname(__file__)
GAME = os.path.join(HERE, '..', '..', 'game')
OUT_DIR = os.path.join(GAME, 'public', 'assets', 'ui-font')
METRICS_TS = os.path.join(GAME, 'src', 'ui', 'kit', 'font-metrics.ts')
FACE = 'barbecho-ui'
LINE_HEIGHT = 12
BASE = 10  # filas desde arriba hasta la línea base
BOX_TOP = 3  # fila de la celda donde empieza la caja de 7
SPACING = 1  # píxeles entre glifos

# Cada glifo: 7 filas de la caja (0–6) y, si baja, filas extra de descendente. Ancho = largo de la fila.
G = {
    ' ': ['...'] * 7,
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
    'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'I': ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
    'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    'N': ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'S': ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    'a': ['....', '....', '.##.', '...#', '.###', '#..#', '.###'],
    'b': ['#...', '#...', '###.', '#..#', '#..#', '#..#', '###.'],
    'c': ['....', '....', '.###', '#...', '#...', '#...', '.###'],
    'd': ['...#', '...#', '.###', '#..#', '#..#', '#..#', '.###'],
    'e': ['....', '....', '.##.', '#..#', '####', '#...', '.###'],
    'f': ['.##', '#..', '###', '#..', '#..', '#..', '#..'],
    'g': ['....', '....', '.###', '#..#', '#..#', '#..#', '.###', '...#', '.##.'],
    'h': ['#...', '#...', '###.', '#..#', '#..#', '#..#', '#..#'],
    'i': ['#', '.', '#', '#', '#', '#', '#'],
    'j': ['..#', '...', '..#', '..#', '..#', '..#', '..#', '#.#', '.#.'],
    'k': ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
    'l': ['#.', '#.', '#.', '#.', '#.', '#.', '.#'],
    'm': ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
    'n': ['....', '....', '###.', '#..#', '#..#', '#..#', '#..#'],
    'o': ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
    'p': ['....', '....', '###.', '#..#', '#..#', '#..#', '###.', '#...', '#...'],
    'q': ['....', '....', '.###', '#..#', '#..#', '#..#', '.###', '...#', '...#'],
    'r': ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
    's': ['....', '....', '.###', '#...', '.##.', '...#', '###.'],
    't': ['.#.', '.#.', '###', '.#.', '.#.', '.#.', '..#'],
    'u': ['....', '....', '#..#', '#..#', '#..#', '#..#', '.###'],
    'v': ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'w': ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
    'x': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    'y': ['....', '....', '#..#', '#..#', '#..#', '#..#', '.###', '...#', '.##.'],
    'z': ['....', '....', '####', '...#', '.##.', '#...', '####'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
    '.': ['.', '.', '.', '.', '.', '.', '#'],
    ',': ['..', '..', '..', '..', '..', '.#', '.#', '#.'],
    ':': ['.', '.', '#', '.', '.', '.', '#'],
    ';': ['..', '..', '.#', '..', '..', '.#', '.#', '#.'],
    '!': ['#', '#', '#', '#', '#', '.', '#'],
    '¡': ['.', '.', '#', '.', '#', '#', '#', '#', '#'],
    '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
    '¿': ['.....', '.....', '..#..', '.....', '..#..', '.##..', '#....', '#...#', '.###.'],
    '-': ['...', '...', '...', '###', '...', '...', '...'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '=': ['....', '....', '####', '....', '####', '....', '....'],
    '/': ['..#', '..#', '.#.', '.#.', '.#.', '#..', '#..'],
    '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
    ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
    '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
    ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
    '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
    '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
    "'": ['#', '#', '.', '.', '.', '.', '.'],
    '«': ['.....', '.....', '..#.#', '.#.#.', '#.#..', '.#.#.', '..#.#'],
    '»': ['.....', '.....', '#.#..', '.#.#.', '..#.#', '.#.#.', '#.#..'],
    '…': ['.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'],
    '·': ['.', '.', '.', '#', '.', '.', '.'],
    '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
    '#': ['.....', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.....'],
    '<': ['...', '..#', '.#.', '#..', '.#.', '..#', '...'],
    '>': ['...', '#..', '.#.', '..#', '.#.', '#..', '...'],
    '_': ['.....', '.....', '.....', '.....', '.....', '.....', '.....', '.....', '#####'],
    '|': ['#', '#', '#', '#', '#', '#', '#'],
    '×': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
}

# Marcas de acento de dos filas, por ancho de la base. Mayúscula: filas 0–1 de la celda, con la 2 libre. Minúscula:
# filas 2–3 de la celda (la libre y la primera de la caja), con la segunda de la caja libre encima de la x-altura.
ACUTE = {2: ['.#', '#.'], 3: ['..#', '.#.'], 4: ['...#', '..#.'], 5: ['...#.', '..#..']}
TILDE = {4: ['.#.#', '#.#.'], 5: ['.#..#', '#.##.']}
DIAER = {4: ['....', '#..#'], 5: ['.....', '.#.#.']}
ACCENTED = {
    'á': ('a', ACUTE), 'í': ('ı', ACUTE), 'é': ('e', ACUTE), 'ó': ('o', ACUTE), 'ú': ('u', ACUTE), 'ü': ('u', DIAER), 'ñ': ('n', TILDE),
    'Á': ('A', ACUTE), 'É': ('E', ACUTE), 'Í': ('I', ACUTE), 'Ó': ('O', ACUTE), 'Ú': ('U', ACUTE),
    'Ü': ('U', DIAER), 'Ñ': ('N', TILDE),
}
# Base de la í: la i sin punto, con una columna más para que la marca se incline.
DOTLESS_I = ['..', '..', '#.', '#.', '#.', '#.', '#.']


def cell(ch):
    """Glifo en filas de celda (LINE_HEIGHT filas) y su ancho."""
    if ch in ACCENTED:
        base, marks = ACCENTED[ch]
        body = DOTLESS_I if base == 'ı' else G[base]
        top = marks[len(body[0])]
    else:
        body, top = G[ch], None
    w = len(body[0])
    rows = ['.' * w for _ in range(LINE_HEIGHT)]
    for i, r in enumerate(body):
        assert len(r) == w, f'{ch!r}: fila {i} de ancho {len(r)} != {w}'
        rows[BOX_TOP + i] = r
    if top:
        upper = ch.isupper()
        start = 0 if upper else BOX_TOP - 1
        if not upper:
            assert '#' not in body[0] + body[1], f'{ch!r}: la marca no deja fila libre sobre la base'
        for i, r in enumerate(top):
            rows[start + i] = r
    return rows, w


def embolden(glyph, w):
    """Negrita: cada píxel se repite a su derecha; el glifo gana una columna."""
    out = []
    for r in glyph:
        r2 = r + '.'
        out.append(''.join('#' if r2[x] == '#' or (x > 0 and r2[x - 1] == '#') else '.' for x in range(w + 1)))
    return out, w + 1


def write_font(name, chars, bold):
    """Hoja PNG + XML BMFont de una variante; devuelve el ancho del lienzo usado (para comprobar)."""
    cols = 16
    cw, ch_ = 7, LINE_HEIGHT
    rows_n = (len(chars) + cols - 1) // cols
    img = Image.new('RGBA', (cols * cw, rows_n * ch_), (0, 0, 0, 0))
    px = img.load()
    entries = []
    for n, c in enumerate(chars):
        glyph, w = cell(c)
        if bold:
            glyph, w = embolden(glyph, w)
        ox, oy = (n % cols) * cw, (n // cols) * ch_
        for y, r in enumerate(glyph):
            for x, v in enumerate(r):
                if v == '#':
                    px[ox + x, oy + y] = (255, 255, 255, 255)
        entries.append(
            f'    <char id="{ord(c)}" x="{ox}" y="{oy}" width="{w}" height="{ch_}" xoffset="0" yoffset="0" '
            f'xadvance="{w + SPACING}" page="0" chnl="15"/>'
        )
    img.save(os.path.join(OUT_DIR, f'{name}.png'))
    xml = '\n'.join([
        '<?xml version="1.0"?>',
        '<font>',
        f'  <info face="{FACE}{"-bold" if bold else ""}" size="{LINE_HEIGHT}" bold="{int(bold)}" italic="0" '
        'charset="" unicode="1" stretchH="100" smooth="0" aa="0" padding="0,0,0,0" spacing="0,0"/>',
        f'  <common lineHeight="{LINE_HEIGHT}" base="{BASE}" scaleW="{img.width}" scaleH="{img.height}" pages="1" '
        'packed="0"/>',
        '  <pages>',
        f'    <page id="0" file="{name}.png"/>',
        '  </pages>',
        f'  <chars count="{len(entries)}">',
        *entries,
        '  </chars>',
        '</font>',
        '',
    ])
    with open(os.path.join(OUT_DIR, f'{name}.xml'), 'w', encoding='utf-8') as f:
        f.write(xml)


def main():
    chars = list(G.keys()) + list(ACCENTED.keys())
    os.makedirs(OUT_DIR, exist_ok=True)
    write_font('ui-font', chars, False)
    write_font('ui-font-bold', chars, True)
    advance = {c: cell(c)[1] + SPACING for c in chars}
    pairs = ', '.join(f'{json.dumps(c, ensure_ascii=False)}: {a}' for c, a in advance.items())
    ts = '\n'.join([
        '// Generado por packages/tools/src/gen-ui-font.py: no editar a mano.',
        '/**',
        ' * Métricas enteras de la fuente pixel de la UI (ADR 0006). `advance` incluye el píxel de separación; la negrita',
        ' * suma `boldExtra` a cada glifo.',
        ' */',
        'export const UI_FONT = {',
        "  key: 'ui-font',",
        "  boldKey: 'ui-font-bold',",
        f'  lineHeight: {LINE_HEIGHT},',
        f'  base: {BASE},',
        f'  spacing: {SPACING},',
        '  boldExtra: 1,',
        f'  advance: {{ {pairs} }} as Readonly<Record<string, number>>,',
        '} as const;',
        '',
    ])
    with open(METRICS_TS, 'w', encoding='utf-8') as f:
        f.write(ts)
    subprocess.run(['pnpm', 'exec', 'prettier', '--write', '--log-level', 'warn', METRICS_TS], check=True)
    print(f'{len(chars)} glifos x 2 variantes → {os.path.normpath(OUT_DIR)}')


if __name__ == '__main__':
    main()
