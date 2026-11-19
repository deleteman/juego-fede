// Cada referencia pack:índice de render.json apunta a un pack declarado y a un índice dentro de su hoja.
import type { RenderConfig } from '../schemas/index.ts';
import type { Issue } from './load.ts';

export function checkFrames(render: RenderConfig): Issue[] {
  const issues: Issue[] = [];
  if (!(render.mapTileset in render.packs)) {
    issues.push({
      file: 'data/config/render.json',
      path: 'mapTileset',
      message: `no existe el pack "${render.mapTileset}"`,
    });
  }
  const refs: [string, string][] = [
    ['player', render.player],
    ...Object.entries(render.zombie).map(([k, v]): [string, string] => [`zombie.${k}`, v]),
    ...Object.entries(render.tilled).map(([k, v]): [string, string] => [`tilled.${k}`, v]),
    ['withered', render.withered],
    ['ash', render.ash],
    ['limed', render.limed],
    ...render.flames.map((v, k): [string, string] => [`flames.${k}`, v]),
    ['pile', render.pile],
    ['coin', render.coin],
    ...Object.entries(render.ui).map(([k, v]): [string, string] => [`ui.${k}`, v]),
    ...Object.entries(render.items).map(([k, v]): [string, string] => [`items.${k}`, v]),
    ...Object.entries(render.weaponIcons).map(([k, v]): [string, string] => [`weaponIcons.${k}`, v]),
    ...Object.entries(render.places).map(([k, v]): [string, string] => [`places.${k}`, v]),
    ...Object.entries(render.crops).flatMap(([k, c]): [string, string][] => [
      ...c.growing.map((v, i): [string, string] => [`crops.${k}.growing.${i}`, v]),
      [`crops.${k}.ready`, c.ready],
    ]),
    ...Object.entries(render.sites).flatMap(([k, stages]): [string, string][] =>
      stages.flatMap((pieces, st) => pieces.map((p, j): [string, string] => [`sites.${k}.${st}.${j}`, p.ref])),
    ),
  ];
  for (const [path, ref] of refs) {
    const [pack = '', index = ''] = ref.split(':');
    if (pack === 'custom') continue; // los valida game (render/sheet.test.ts)
    const p = render.packs[pack];
    const i = Number(index);
    if (p === undefined) issues.push({ file: 'data/config/render.json', path, message: `no existe el pack "${pack}"` });
    else if (!Number.isInteger(i) || i < 0 || i >= p.cols * p.rows) {
      issues.push({
        file: 'data/config/render.json',
        path,
        message: `índice ${index} fuera de ${pack} (${p.cols}×${p.rows})`,
      });
    }
  }
  return issues;
}
