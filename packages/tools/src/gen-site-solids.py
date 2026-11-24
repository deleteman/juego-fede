#!/usr/bin/env python3
# Genera `solids` de cada solar (content/data/sites/<id>.json) desde lo que se ve: por etapa, las casillas donde un
# objeto que se alza (muro, muñón, roca, tronco tirado, mueble) toca el suelo. Así el choque cae donde está la base
# dibujada, también en las piezas desplazadas medio tile.
#
# Por etapa, las piezas wall/inner que no son `flat` se agrupan en objetos como el orden por Y (game/render/
# house-layout.ts): misma capa y misma fila de alzado (`castFrom`, o la suya), y píxeles opacos que se tocan en
# horizontal. La base del objeto es su última fila opaca (como `opaqueBottom`); son sólidas las casillas de esa fila
# donde la base cubre al menos MIN_COVER px. La puerta del solar nunca es sólida.
# Requiere Python 3 con Pillow. Uso: pnpm sites:solids
import json
import os
import subprocess

from PIL import Image

TILE = 16
MIN_COVER = 4  # px opacos de la base dentro de una casilla para que choque
ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
DATA = os.path.join(ROOT, 'packages', 'content', 'data')
ASSETS = os.path.join(ROOT, 'packages', 'game', 'public', 'assets')

render = json.load(open(os.path.join(DATA, 'config', 'render.json')))
sheets = {}


def frame(ref, flip):
    """Tile RGBA de `pack:índice` (espejado si `flip`), o None si no es de un pack (custom)."""
    pack, idx = ref.split(':')
    meta = render['packs'].get(pack)
    if meta is None:
        return None
    if pack not in sheets:
        sheets[pack] = Image.open(os.path.join(ASSETS, meta['path'])).convert('RGBA')
    i = int(idx)
    x, y = (i % meta['cols']) * TILE, (i // meta['cols']) * TILE
    tile = sheets[pack].crop((x, y, x + TILE, y + TILE))
    return tile.transpose(Image.FLIP_LEFT_RIGHT) if flip else tile


def opaque_cells(pieces, ox, oy):
    """Píxeles opacos de mundo por objeto: lista de (clave, set de (x, y))."""
    out = []
    for p in pieces:
        if p['layer'] not in ('wall', 'inner') or p.get('flat', False):
            continue
        for r in range(p.get('h', 1)):
            for c in range(p.get('w', 1)):
                img = frame(p['ref'], p.get('flipX', False))
                if img is None:
                    continue
                row = p['dy'] + r
                key = (p['layer'], max(p.get('castFrom', row), row))
                x0 = round((ox + p['dx'] + c) * TILE)
                y0 = round((oy + row) * TILE)
                px = img.load()
                pts = {(x0 + i, y0 + j) for j in range(TILE) for i in range(TILE) if px[i, j][3] > 0}
                if pts:
                    out.append((key, pts))
    return out


def objects(cells):
    """Une las piezas de la misma clave cuyos píxeles se tocan en horizontal (o se solapan)."""
    groups = []
    for key, pts in cells:
        xs = {x for x, _ in pts}
        lo, hi = min(xs), max(xs)
        merged = [g for g in groups if g[0] == key and g[1] <= hi + 1 and lo <= g[2] + 1]
        for g in merged:
            groups.remove(g)
            pts = pts | g[3]
            lo, hi = min(lo, g[1]), max(hi, g[2])
        groups.append((key, lo, hi, pts))
    return [g[3] for g in groups]


def solids_of(pieces, ox, oy, door):
    cells = set()
    for pts in objects(opaque_cells(pieces, ox, oy)):
        bottom = max(y for _, y in pts)
        row = bottom // TILE
        cover = {}
        for x, y in pts:
            if y // TILE == row:
                cover.setdefault(x // TILE, set()).add(x)
        for tx, xs in cover.items():
            if len(xs) >= MIN_COVER and (tx, row) != door:
                cells.add((tx, row))
    return sorted(cells, key=lambda c: (c[1], c[0]))


for site_id, stages in render['sites'].items():
    path = os.path.join(DATA, 'sites', f'{site_id}.json')
    site = json.load(open(path))
    ox, oy = site['origin']
    door = tuple(site['door'])
    site['solids'] = [[list(c) for c in solids_of(st, ox, oy, door)] for st in stages]
    with open(path, 'w') as f:
        f.write(json.dumps(site, indent=2) + '\n')
    subprocess.run(['pnpm', 'exec', 'prettier', '--write', path], cwd=ROOT, check=True, capture_output=True)
    print(f"{site_id}: {' / '.join(str(len(s)) for s in site['solids'])} casillas sólidas por etapa")
