// Sprites propios de 16×16 para lo que no está en la hoja de Kenney. Una letra por píxel; '.' = transparente.
// Se pintan en la fila extra de la hoja combinada (sheet.ts) y se usan con `custom:<id>` en content/data/config/render.json.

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
};

export const CUSTOM_SPRITES: Readonly<Record<string, readonly string[]>> = {
  // Tierra labrada: surcos horizontales; cubre todo el tile para que los campos se lean continuos.
  tilled: [
    'tttttttttttttttt',
    'llllllllllllllll',
    'tttttttttttttttt',
    'rrrrrrrrrrrrrrrr',
    'tttttttttttttttt',
    'llllllllllllllll',
    'tttttttttttttttt',
    'rrrrrrrrrrrrrrrr',
    'tttttttttttttttt',
    'llllllllllllllll',
    'tttttttttttttttt',
    'rrrrrrrrrrrrrrrr',
    'tttttttttttttttt',
    'llllllllllllllll',
    'tttttttttttttttt',
    'rrrrrrrrrrrrrrrr',
  ],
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
