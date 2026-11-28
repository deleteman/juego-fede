// Comandos del jugador: se encolan desde fuera y se aplican al inicio del tick.

/**
 * Labor sobre un tile (x, y) del mapa con la herramienta `tool` en mano ('hands' o un arma de content);
 * la sim comprueba que la herramienta admite el verbo (content farm.tools) y el alcance desde el jugador.
 */
type TileCommand<T extends string> = {
  readonly type: T;
  readonly x: number;
  readonly y: number;
  readonly tool: string;
};

export type Command =
  | { readonly type: 'noop' }
  /** Dirección del joystick; la sim la sanea (finita, longitud ≤ 1). */
  | { readonly type: 'setMoveIntent'; readonly dx: number; readonly dy: number }
  | TileCommand<'till'>
  /** `crop` es el id de content (p. ej. 'wheat'). */
  | (TileCommand<'plant'> & { readonly crop: string })
  | TileCommand<'water'>
  | TileCommand<'harvest'>
  /** Recoger: todo lo que hay en el suelo de (x, y) pasa a la mochila, objeto a objeto, hasta llenarla. */
  | TileCommand<'pickup'>
  /**
   * Lleva `qty` unidades de `item` de un almacén a otro (ids de content), primero las más viejas.
   * (x, y) es el tile cuando uno de los dos es el suelo; si no, −1.
   */
  | {
      readonly type: 'move';
      readonly from: string;
      readonly to: string;
      readonly item: string;
      readonly qty: number;
      readonly x: number;
      readonly y: number;
    }
  /** Pone la estación a hacer la receta (ids de content); consume las entradas de la mochila. */
  | { readonly type: 'process'; readonly station: string; readonly recipe: string }
  /** Vende `qty` unidades de la mochila al vendedor (ids de content), primero las más viejas. */
  | { readonly type: 'sell'; readonly vendor: string; readonly item: string; readonly qty: number }
  /** Refugiarse: dormir hasta el amanecer. Solo de noche (entre el atardecer y el amanecer). */
  | { readonly type: 'sleep' }
  /** Silbar: un pulso de sonido donde está el jugador. Cualquier cosa que suene es una herramienta. */
  | { readonly type: 'whistle' }
  /** Compra `qty` unidades de `item` al vendedor (ids de content); van a la mochila. */
  | { readonly type: 'buy'; readonly vendor: string; readonly item: string; readonly qty: number }
  /** Echar cal en (x, y): gasta una cal de la mochila. */
  | TileCommand<'lime'>
  /** Prender fuego en (x, y): gasta unas cerillas de la mochila. */
  | TileCommand<'ignite'>
  /** Hachazo al árbol cuya base es (x, y); al último golpe cae y deja leña en el suelo. */
  | TileCommand<'chop'>
  /** Levantar con las manos el solar cuya huella contiene (x, y): aporta leña o martilla la etapa en curso. */
  | TileCommand<'build'>
  /**
   * Golpe con `weapon` (id de content, del kit) al zombie al alcance más cercano al punto (x, y), en tiles
   * con decimales: es donde el jugador apunta, no un tile.
   */
  | { readonly type: 'attack'; readonly weapon: string; readonly x: number; readonly y: number }
  /**
   * Dispara o lanza `weapon` (del kit, a distancia o arrojadiza) hacia (x, y), en tiles con decimales;
   * cae como mucho a su alcance.
   */
  | { readonly type: 'throw'; readonly weapon: string; readonly x: number; readonly y: number }
  /** Esquive: impulso corto en la dirección (dx, dy); si es nula, en la del joystick. */
  | { readonly type: 'dodge'; readonly dx: number; readonly dy: number }
  /** Toque rápido para soltarse de un agarrón; fuera de uno no hace nada. */
  | { readonly type: 'struggle' }
  /**
   * Coloca un componente de trampa (id de content) en el tile (x, y); el cable trampa se tiende hasta (x2, y2),
   * el resto ignora (x2, y2). ADR 0005.
   */
  | {
      readonly type: 'trapPlace';
      readonly component: string;
      readonly x: number;
      readonly y: number;
      readonly x2: number;
      readonly y2: number;
    }
  /** Cable del componente `from` al puerto `port` ('in', 'a', 'b' o 'power') del componente `to` (ids estables). */
  | { readonly type: 'trapWire'; readonly from: number; readonly to: number; readonly port: string }
  /** Retira el componente `id` y sus cables. */
  | { readonly type: 'trapRemove'; readonly id: number }
  /** Vuelve a tensar la cuerda del componente mecánico `id` (placa, cable trampa, foso, cuchilla). */
  | { readonly type: 'trapRearm'; readonly id: number }
  /** Prueba de día: dispara a mano el sensor `id` (placa, cable trampa o fotocélula). */
  | { readonly type: 'trapTest'; readonly id: number };

export type CommandType = Command['type'];

/** Código binario de cada comando para el guardado. Nunca reutilizar un código. */
export const COMMAND_OPCODES: Readonly<Record<CommandType, number>> = {
  noop: 0,
  setMoveIntent: 1,
  till: 2,
  plant: 3,
  water: 4,
  harvest: 5,
  move: 6,
  process: 7,
  sell: 8,
  sleep: 9,
  pickup: 10,
  whistle: 11,
  buy: 12,
  lime: 13,
  ignite: 14,
  attack: 15,
  throw: 16,
  dodge: 17,
  struggle: 18,
  chop: 19,
  build: 20,
  trapPlace: 21,
  trapWire: 22,
  trapRemove: 23,
  trapRearm: 24,
  trapTest: 25,
};

/** Coordenada en u16; −1 (sin tile) viaja como 0xffff y vuelve como −1. */
const NO_COORD = 0xffff;
const coordOut = (v: number): number => (v < 0 ? NO_COORD : v & 0xffff);
const coordIn = (v: number): number => (v === NO_COORD ? -1 : v);
const strSize = (v: string): number => 1 + Math.min(255, v.length);

function writeStr(view: DataView, o: number, v: string): number {
  const len = Math.min(255, v.length);
  view.setUint8(o++, len);
  for (let i = 0; i < len; i++) view.setUint8(o++, v.charCodeAt(i) & 0x7f);
  return o;
}

function readStr(view: DataView, o: number): { value: string; next: number } {
  const len = view.getUint8(o++);
  let value = '';
  for (let i = 0; i < len; i++) value += String.fromCharCode(view.getUint8(o++));
  return { value, next: o };
}

const TILE_TYPES = ['till', 'plant', 'water', 'harvest'] as const;

/** Bytes de payload tras el opcode en el guardado. */
export function commandPayloadSize(command: Command): number {
  switch (command.type) {
    case 'noop':
      return 0;
    case 'setMoveIntent':
      return 16;
    case 'plant':
      return 4 + strSize(command.crop) + strSize(command.tool);
    case 'move':
      return strSize(command.from) + strSize(command.to) + strSize(command.item) + 2 + 4;
    case 'process':
      return strSize(command.station) + strSize(command.recipe);
    case 'sell':
    case 'buy':
      return strSize(command.vendor) + strSize(command.item) + 2;
    case 'sleep':
    case 'whistle':
    case 'struggle':
      return 0;
    case 'attack':
    case 'throw':
      return 8 + strSize(command.weapon);
    case 'dodge':
      return 8;
    case 'trapPlace':
      return strSize(command.component) + 8;
    case 'trapWire':
      return 8 + strSize(command.port);
    case 'trapRemove':
    case 'trapRearm':
    case 'trapTest':
      return 4;
    case 'till':
    case 'water':
    case 'harvest':
    case 'pickup':
    case 'lime':
    case 'ignite':
    case 'chop':
    case 'build':
      return 4 + strSize(command.tool);
  }
}

export function writeCommand(view: DataView, o: number, command: Command): number {
  view.setUint8(o++, COMMAND_OPCODES[command.type]);
  switch (command.type) {
    case 'noop':
      return o;
    case 'setMoveIntent':
      view.setFloat64(o, command.dx, true);
      view.setFloat64(o + 8, command.dy, true);
      return o + 16;
    case 'till':
    case 'plant':
    case 'water':
    case 'harvest':
    case 'pickup':
    case 'lime':
    case 'ignite':
    case 'chop':
    case 'build':
      // Coordenadas de tile en u16 (fuera de rango se rechaza al aplicar, no al guardar).
      view.setUint16(o, coordOut(command.x), true);
      view.setUint16(o + 2, coordOut(command.y), true);
      o += 4;
      if (command.type === 'plant') o = writeStr(view, o, command.crop);
      return writeStr(view, o, command.tool);
    case 'move':
      o = writeStr(view, o, command.from);
      o = writeStr(view, o, command.to);
      o = writeStr(view, o, command.item);
      view.setUint16(o, Math.max(0, Math.min(0xffff, Math.floor(command.qty))), true);
      view.setUint16(o + 2, coordOut(command.x), true);
      view.setUint16(o + 4, coordOut(command.y), true);
      return o + 6;
    case 'process':
      return writeStr(view, writeStr(view, o, command.station), command.recipe);
    case 'sell':
    case 'buy':
      o = writeStr(view, writeStr(view, o, command.vendor), command.item);
      view.setUint16(o, Math.max(0, Math.min(0xffff, Math.floor(command.qty))), true);
      return o + 2;
    case 'sleep':
    case 'whistle':
    case 'struggle':
      return o;
    case 'attack':
    case 'throw':
      view.setFloat32(o, command.x, true);
      view.setFloat32(o + 4, command.y, true);
      return writeStr(view, o + 8, command.weapon);
    case 'dodge':
      view.setFloat32(o, command.dx, true);
      view.setFloat32(o + 4, command.dy, true);
      return o + 8;
    case 'trapPlace':
      o = writeStr(view, o, command.component);
      view.setUint16(o, coordOut(command.x), true);
      view.setUint16(o + 2, coordOut(command.y), true);
      view.setUint16(o + 4, coordOut(command.x2), true);
      view.setUint16(o + 6, coordOut(command.y2), true);
      return o + 8;
    case 'trapWire':
      view.setUint32(o, command.from >>> 0, true);
      view.setUint32(o + 4, command.to >>> 0, true);
      return writeStr(view, o + 8, command.port);
    case 'trapRemove':
    case 'trapRearm':
    case 'trapTest':
      view.setUint32(o, command.id >>> 0, true);
      return o + 4;
  }
}

/** Guardado desde el que las labores de tile llevan la herramienta en mano. */
const TOOL_SINCE = 18;

/**
 * Herramienta de una labor leída de un guardado anterior a TOOL_SINCE, cuando aún no viajaba:
 * la que la hacía entonces (la pala labraba; lo demás, a mano).
 */
const legacyTool = (type: string): string => (type === 'till' ? 'shovel' : 'hands');

/** Lee la herramienta tras el payload de una labor de tile (o la deduce en guardados viejos). */
function readTool(view: DataView, o: number, type: string, version: number): { value: string; next: number } {
  return version >= TOOL_SINCE ? readStr(view, o) : { value: legacyTool(type), next: o };
}

/** Lee un comando en `o` de un guardado `version`; devuelve null si el opcode es desconocido. */
export function readCommand(
  view: DataView,
  o: number,
  version: number = TOOL_SINCE,
): { command: Command; next: number } | null {
  const op = view.getUint8(o++);
  switch (op) {
    case 0:
      return { command: { type: 'noop' }, next: o };
    case 1:
      return {
        command: { type: 'setMoveIntent', dx: view.getFloat64(o, true), dy: view.getFloat64(o + 8, true) },
        next: o + 16,
      };
    case 2:
    case 3:
    case 4:
    case 5: {
      const x = coordIn(view.getUint16(o, true));
      const y = coordIn(view.getUint16(o + 2, true));
      const type = TILE_TYPES[op - 2] ?? 'till';
      if (type !== 'plant') {
        const tool = readTool(view, o + 4, type, version);
        return { command: { type, x, y, tool: tool.value }, next: tool.next };
      }
      const crop = readStr(view, o + 4);
      const tool = readTool(view, crop.next, type, version);
      return { command: { type, x, y, crop: crop.value, tool: tool.value }, next: tool.next };
    }
    case 6: {
      const from = readStr(view, o);
      const to = readStr(view, from.next);
      const item = readStr(view, to.next);
      o = item.next;
      const qty = view.getUint16(o, true);
      const x = coordIn(view.getUint16(o + 2, true));
      const y = coordIn(view.getUint16(o + 4, true));
      return {
        command: { type: 'move', from: from.value, to: to.value, item: item.value, qty, x, y },
        next: o + 6,
      };
    }
    case 7: {
      const station = readStr(view, o);
      const recipe = readStr(view, station.next);
      return { command: { type: 'process', station: station.value, recipe: recipe.value }, next: recipe.next };
    }
    case 8:
    case 12: {
      const vendor = readStr(view, o);
      const item = readStr(view, vendor.next);
      const qty = view.getUint16(item.next, true);
      const type = op === 8 ? 'sell' : 'buy';
      return { command: { type, vendor: vendor.value, item: item.value, qty }, next: item.next + 2 };
    }
    case 13:
    case 14:
    case 19:
    case 20: {
      const x = coordIn(view.getUint16(o, true));
      const y = coordIn(view.getUint16(o + 2, true));
      const type = op === 13 ? 'lime' : op === 14 ? 'ignite' : op === 19 ? 'chop' : 'build';
      const tool = readTool(view, o + 4, type, version);
      return { command: { type, x, y, tool: tool.value }, next: tool.next };
    }
    case 9:
      return { command: { type: 'sleep' }, next: o };
    case 11:
      return { command: { type: 'whistle' }, next: o };
    case 10: {
      const tool = readTool(view, o + 4, 'pickup', version);
      const x = coordIn(view.getUint16(o, true));
      const y = coordIn(view.getUint16(o + 2, true));
      return { command: { type: 'pickup', x, y, tool: tool.value }, next: tool.next };
    }
    case 15:
    case 16: {
      const weapon = readStr(view, o + 8);
      const type = op === 15 ? 'attack' : 'throw';
      return {
        command: { type, weapon: weapon.value, x: view.getFloat32(o, true), y: view.getFloat32(o + 4, true) },
        next: weapon.next,
      };
    }
    case 17:
      return {
        command: { type: 'dodge', dx: view.getFloat32(o, true), dy: view.getFloat32(o + 4, true) },
        next: o + 8,
      };
    case 18:
      return { command: { type: 'struggle' }, next: o };
    case 21: {
      const component = readStr(view, o);
      o = component.next;
      const [x, y, x2, y2] = [0, 2, 4, 6].map((d) => coordIn(view.getUint16(o + d, true))) as [
        number,
        number,
        number,
        number,
      ];
      return { command: { type: 'trapPlace', component: component.value, x, y, x2, y2 }, next: o + 8 };
    }
    case 22: {
      const port = readStr(view, o + 8);
      const from = view.getUint32(o, true);
      const to = view.getUint32(o + 4, true);
      return { command: { type: 'trapWire', from, to, port: port.value }, next: port.next };
    }
    case 23:
    case 24:
    case 25: {
      const type = op === 23 ? 'trapRemove' : op === 24 ? 'trapRearm' : 'trapTest';
      return { command: { type, id: view.getUint32(o, true) }, next: o + 4 };
    }
    default:
      return null;
  }
}
