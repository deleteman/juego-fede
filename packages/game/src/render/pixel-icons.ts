// Iconos propios de la interfaz (16×16, misma notación y paleta que pixel-art.ts), para los que Kenney no
// tiene uno que se lea a su escala. Se suman a CUSTOM_SPRITES y se usan con `custom:<id>`.

export const UI_ICONS: Readonly<Record<string, readonly string[]>> = {
  // Silbar: corchea (cabeza abajo a la izquierda, plica y bandera).
  whistle: [
    '........ddd.....',
    '.......dwwdd....',
    '.......dwwwdd...',
    '.......dwwdwwd..',
    '.......dwwddwwd.',
    '.......dwwd.dwd.',
    '.......dwwd.dwd.',
    '.......dwwd.dd..',
    '.......dwwd.....',
    '...ddddwwwd.....',
    '..dwwwwwwwd.....',
    '.dwwwwwwwwd.....',
    '.dwwwwwwwwd.....',
    '..dwwwwwwd......',
    '...dddddd.......',
    '................',
  ],
  // Montar: llave inglesa en diagonal, boca arriba a la derecha.
  build: [
    '..........dddd..',
    '.........dwwd...',
    '........dwwd..d.',
    '........dwwd.dwd',
    '........dwwwwwwd',
    '.......dwwwwwwd.',
    '......dwwwdddd..',
    '.....dwwwd......',
    '....dwwwd.......',
    '...dwwwd........',
    '..dwwwd.........',
    '.dwwwd..........',
    'dwwwd...........',
    'dwwd............',
    '.dd.............',
    '................',
  ],
};
