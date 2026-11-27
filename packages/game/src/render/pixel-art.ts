// Sprites propios de 16×16 para lo que no está en la hoja de Kenney. Una letra por píxel; '.' = transparente.
// Se pintan en la fila extra de la hoja combinada (sheet.ts) y se usan con `custom:<id>` en content/data/config/render.json.

import { AGENT_SPRITES } from './agent-sprites';
import { UI_ICONS } from './pixel-icons';

export const PALETTE: Readonly<Record<string, string>> = {
  y: '#f2c53d', // amarillo pétalo
  o: '#d9822b', // naranja sombra de pétalo
  b: '#6b4226', // marrón semillas
  d: '#3d2516', // marrón oscuro
  g: '#3fb862', // verde
  k: '#1e6b3a', // verde oscuro
  w: '#cfc6b8', // crema (como los iconos de Kenney)
  t: '#c98e5a', // tierra (Tiny Farm)
  r: '#8b5a36', // surco
  l: '#dfac74', // tierra al sol
  a: '#4a4440', // ceniza
  c: '#2a2624', // carbón
  m: '#ece8dc', // cal
  e: '#c8321e', // llama roja
  h: '#fff2b0', // corazón de la llama
  s: '#aab4bc', // acero
  n: '#66707a', // acero en sombra
  p: '#e3ac80', // piel
  q: '#b97a52', // piel en sombra
  Z: '#ffffff', // blanco para teñir (agentes)
  X: '#c4c4c4', // gris claro para teñir
  V: '#8c8c8c', // gris oscuro para teñir
};

export const CUSTOM_SPRITES: Readonly<Record<string, readonly string[]>> = {
  // Pipas de girasol: flor vista de frente, corazón de semillas.
  sunflower: [
    '................',
    '......y..y......',
    '...y..yyyy..y...',
    '....yyyoyyyyy...',
    '..yyyobbbbyyy...',
    '...yybdbdbbyyy..',
    '..yyobbdbdbbyy..',
    '.yyyobdbdbdbyyy.',
    '..yyobbdbdbbyy..',
    '...yybdbdbbyyy..',
    '..yyyobbbbyyy...',
    '....yyyoyyyy....',
    '...y..yyyy..y...',
    '......y.gy......',
    '........g.......',
    '........k.......',
  ],
  // Ceniza: manchas de carbón y ceniza que dejan ver el suelo entre ellas.
  ash: [
    'a.aa..c.a..aa.a.',
    '.acaa.aa..acaa..',
    'aaca.a.caa.aa.ca',
    '.a..aac.aa..ac..',
    'a.caa.aa.ca.aa.a',
    '.aa..acaa..acaa.',
    'ca.a.aa.ca.a..ac',
    '.aac..a.aac.aa..',
    'a.aa.caa..aa.ca.',
    '.ca.aa..ac.a.aa.',
    'aa.ac.aa.a.aca.a',
    '.a.aa.c.aa.a..a.',
    'acaa..aa..caa.ac',
    '.a..aca.aa.a.aa.',
    'a.aa.a..ca.aa.c.',
    '.ac..aa.a..ca.a.',
  ],
  // Cal: polvo blanco salpicado, más denso en el centro.
  limed: [
    '..m.....m....m..',
    'm....m.....m....',
    '...m...m..m...m.',
    '.m...mm.m....m..',
    '....m.mm.mm.m...',
    'm.m..mmmm.m...m.',
    '...mm.mmmmm.m...',
    '.m..mmmmmm.mm..m',
    '...m.mmmmmmm.m..',
    'm..mm.mmmm.m....',
    '..m..m.mm.m..m..',
    '.m...m..m...m..m',
    '....m..m..m.....',
    'm.m....m....m.m.',
    '...m.m....m.....',
    '.m.....m..m...m.',
  ],
  // Llamas: tres poses que se alternan; el corazón claro abajo y las lenguas rojas arriba.
  'flame-a': [
    '................',
    '.......e........',
    '......ee........',
    '......eo....e...',
    '.....eoo...ee...',
    '..e..eoy...eo...',
    '..ee.eoye.eoo...',
    '..eoeeoyyeeoye..',
    '.eeoooyyyoooye..',
    '.eoooyyhyyoyyoe.',
    '.eooyyhhhyyyyoe.',
    'eeoyyyhhhhyyhoee',
    'eoyyhhhhhhhhhyoe',
    'eoyyhhhhhhhhyyoe',
    '.eooyyyyyyyyooe.',
    '..eeeoooooooee..',
  ],
  'flame-b': [
    '................',
    '..........e.....',
    '...e......ee....',
    '...ee....eoe....',
    '...eoe...eoe....',
    '...eoe..eooe..e.',
    '..eooe..eoyoe.e.',
    '..eoyoeeeoyoeeo.',
    '.eeoyyooooyyoeoe',
    '.eooyyyyhyyyooe.',
    '.eoyyhhhhhyyyoe.',
    'eeoyyhhhhhhyyoee',
    'eoyyhhhhhhhhyyoe',
    'eoyhhhhhhhhhhyoe',
    '.eooyyyyyyyyooe.',
    '..eeeoooooooee..',
  ],
  'flame-c': [
    '................',
    '.....e..........',
    '.....ee.....e...',
    '....eoe....ee...',
    '....eoe...eoe...',
    '.e..eooe..eoe...',
    '.ee.eoyoe.eooe..',
    '.eoeeoyyeeooye..',
    '.eooooyyooyyye..',
    'eeoyyyhyyyyhyoe.',
    'eooyyhhhhyhhyoe.',
    'eoyyhhhhhhhhyoee',
    'eoyhhhhhhhhhhyoe',
    'eoyyhhhhhhhhyyoe',
    '.eooyyyyyyyyooe.',
    '..eeeoooooooee..',
  ],
  // Manos: palma abierta de frente, cuatro dedos arriba y el pulgar a la izquierda.
  hands: [
    '................',
    '.....d.d.d......',
    '....dpdpdpd.....',
    '....dpdpdpdd....',
    '....dpdpdpdpd...',
    '....dpdpdpdpd...',
    '.d..dpppppppd...',
    'dpd.dpppppppd...',
    'dppddppppppqd...',
    '.dpppppppppqd...',
    '..dpppppppqqd...',
    '...dpppppqqd....',
    '....dppppqqd....',
    '....dppppqd.....',
    '.....ddddd......',
    '................',
  ],
  // Hacha: hoja de acero a la izquierda de un mango vertical.
  axe: [
    '................',
    '........dddd....',
    '.....ddddlbd....',
    '....dsnndlbd....',
    '...dsnnndlbd....',
    '..dsnnnndlbd....',
    '...dsnnndlbd....',
    '....dsnndlbd....',
    '.....ddddlbd....',
    '........dlbd....',
    '........dlbd....',
    '........dlbd....',
    '........dlbd....',
    '........dlbd....',
    '........dddd....',
    '................',
  ],
  // Pala: mango de madera en diagonal con empuñadura en D y hoja de acero abajo a la izquierda.
  shovel: [
    '................',
    '..........dddd..',
    '..........d..d..',
    '..........dddd..',
    '..........dbd...',
    '.........dbd....',
    '........dbd.....',
    '.......dbd......',
    '...ddddbd.......',
    '..dssssd........',
    '.dsssnnd........',
    '.dssnnnd........',
    '.dsnnnd.........',
    '.dsnnd..........',
    '..ddd...........',
    '................',
  ],
  // Tirachinas: horquilla de madera y la goma en V con una piedra pálida en el vértice.
  slingshot: [
    '................',
    '..ddd.....ddd...',
    '..dldc...cdld...',
    '..dld.c.c.dld...',
    '..dld.cmc.dld...',
    '..dld..c..dld...',
    '..dlbd...dlbd...',
    '...dlbd.dlbd....',
    '....dlbdlbd.....',
    '.....dlbbd......',
    '.....dlbbd......',
    '.....dlbbd......',
    '.....dlbbd......',
    '.....dlbbd......',
    '.....ddddd......',
    '................',
  ],
  // Petardo: cilindro rojo con dos bandas de papel y la mecha encendida.
  firecracker: [
    '................',
    '..........y.....',
    '.........yhy....',
    '..........y.....',
    '.........d......',
    '........d.......',
    '.......dd.......',
    '.....dddddd.....',
    '.....dwwwwd.....',
    '.....deeeod.....',
    '.....deeeod.....',
    '.....dwwwwd.....',
    '.....deeeod.....',
    '.....deeeod.....',
    '.....dddddd.....',
    '................',
  ],
  // Biodiésel: bidón verde con asa y una gota.
  biodiesel: [
    '................',
    '.....kkkkk......',
    '....kk...kk.ww..',
    '....k.....kww...',
    '..kkkkkkkkkkkk..',
    '..kggggggggggk..',
    '..kgggggggwggk..',
    '..kggggggwwwgk..',
    '..kgggggwwwwgk..',
    '..kgggggwwwwgk..',
    '..kggggggwwggk..',
    '..kggggggggggk..',
    '..kggggggggggk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  // Leña: troncos apilados vistos de punta, corteza marrón y anillos al sol.
  firewood: [
    '................',
    '................',
    '................',
    '......dddd......',
    '.....dlllld.....',
    '.....dlrrld.....',
    '....ddllllddd...',
    '...dlllldlllld..',
    '...dlrrldlrrld..',
    '..ddllllddllldd.',
    '.dlllldlllldllld',
    '.dlrrldlrrldlrrd',
    '.dlllldlllldllld',
    '..dddd.dddd.ddd.',
    '................',
    '................',
  ],
  // Tablas: dos tablones apilados, madera clara con veta y canto oscuro.
  plank: [
    '................',
    '................',
    '................',
    '................',
    'dddddddddddddd..',
    'dlllllllllllld..',
    'dlltllllllltld..',
    'dddddddddddddd..',
    '..dddddddddddddd',
    '..dllllllllllld.',
    '..dllltllllllld.',
    '..dlllllllltlld.',
    '..dddddddddddddd',
    '................',
    '................',
    '................',
  ],
  // Estacas: tres postes aguzados, de pie.
  stake: [
    '................',
    '..ddd...........',
    '..dld.....ddd...',
    '..dld.....dld...',
    '..dtd..ddddtd...',
    '..dld..dlddld...',
    '..dld..dtddld...',
    '..dtd..dlddtd...',
    '..dld..dlddld...',
    '..dld..dtddld...',
    '...d...dldd.d...',
    '.......dld......',
    '........d.......',
    '................',
    '................',
    '................',
  ],
  // Chatarra: un montón de chapa y hierro torcido, acero con sombra.
  scrap: [
    '................',
    '................',
    '................',
    '................',
    '.......dd.......',
    '......dssd......',
    '.....dsnnsd.dd..',
    '..dd.dsssnddssd.',
    '.dssddnssnddsnd.',
    '.dsnsssnddsssnd.',
    'dsnnssnsssnnssnd',
    'dssnnsssnsssnnsd',
    '.dddddddddddddd.',
    '................',
    '................',
    '................',
  ],
  // Bisagras: dos hojas de acero unidas por el canuto, con tornillos.
  hinge: [
    '................',
    '................',
    '................',
    '..ddddd.ddddd...',
    '..dsssdndsssd...',
    '..dscsdndscsd...',
    '..dsssdndsssd...',
    '..dsssdndsssd...',
    '..dsssdndsssd...',
    '..dscsdndscsd...',
    '..dsssdndsssd...',
    '..ddddd.ddddd...',
    '................',
    '................',
    '................',
    '................',
  ],
  // Clavos: tres clavos de cabeza ancha, de pie.
  nail: [
    '................',
    '................',
    '..ddddd.........',
    '..dsssd..ddddd..',
    '..ddddd..dsssd..',
    '...dnd...ddddd..',
    '...dnd....dnd...',
    '...dnd....dnd...',
    '...dnd....dnd...',
    '...dnd....dnd...',
    '...dnd....dnd...',
    '....d.....dnd...',
    '...........d....',
    '................',
    '................',
    '................',
  ],
  // Banco de trabajo: tablero de madera con una sierra encima, sobre cuatro patas.
  workbench: [
    '................',
    '................',
    '................',
    '................',
    '.dddddddddddddd.',
    '.dlllllllllllld.',
    '.dlbbssssssnlld.',
    '.dlbbnsnsnsnlld.',
    '.dllllllltlllld.',
    '.dltllllllllltd.',
    '.dddddddddddddd.',
    '.drrd......drrd.',
    '.drrd......drrd.',
    '.drrd......drrd.',
    '.dddd......dddd.',
    '................',
  ],
  ...UI_ICONS,
  ...AGENT_SPRITES,
};

/** Pinta `sprite` en (x, y) de un contexto 2D, píxel a píxel. */
export function paintSprite(ctx: CanvasRenderingContext2D, sprite: readonly string[], x: number, y: number): void {
  for (let r = 0; r < sprite.length; r++) {
    const row = sprite[r] ?? '';
    for (let c = 0; c < row.length; c++) {
      const color = PALETTE[row[c] ?? '.'];
      if (color === undefined) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
}
