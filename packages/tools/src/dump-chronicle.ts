// `pnpm chronicle -- --days 3 --seed 7 [--type rain.start] [--limit 200] [--locale es] [--player farmer|walker]`: la Crónica con sus causas.
import { CONTENT, createTranslator, resolveLocale } from '@barbecho/content';
import type { SimEvent } from '@barbecho/sim';
import { playerScript, PLAYERS, type PlayerName } from '../../../tests/sim/scripted-player';
import { parseRunArgs } from './args';
import { createDescriber, formatChronicle } from './chronicle-format';
import { simulate } from './simulate';

const { days, seed, flags } = parseRunArgs(process.argv.slice(2), {
  type: { type: 'string' },
  limit: { type: 'string' },
  locale: { type: 'string' },
  player: { type: 'string' },
});
const locale = resolveLocale(CONTENT, typeof flags['locale'] === 'string' ? [flags['locale']] : []);
const describe = createDescriber(createTranslator(CONTENT, locale), CONTENT);
const limit = Number(flags['limit'] ?? 200);
const only = typeof flags['type'] === 'string' ? flags['type'] : null;
const ticksPerDay = CONTENT.config.ticksPerDay;
const player = (flags['player'] ?? 'farmer') as PlayerName;
if (!PLAYERS.includes(player)) throw new Error(`--player debe ser ${PLAYERS.join(' | ')}`);
const events: SimEvent[] = [];

simulate({
  seed,
  days,
  content: CONTENT,
  script: playerScript(player, CONTENT),
  // Se guardan todos para resolver causas; el filtro y el límite se aplican al imprimir.
  onTick: (_w, tickEvents) => {
    for (const e of tickEvents) events.push(e);
  },
});

const shown = only === null ? events : events.filter((e) => e.type === only);
const lines = formatChronicle(events, ticksPerDay, describe).filter(
  (_, i) => only === null || events[i]?.type === only,
);
console.log(`crónica · seed ${seed} · ${days} ${days === 1 ? 'día' : 'días'} · ${shown.length} eventos`);
if (lines.length === 0) console.log('  (sin eventos: ningún sistema emite todavía)');
for (const line of lines.slice(-limit)) console.log(`  ${line}`);
if (lines.length > limit) console.log(`  … ${lines.length - limit} anteriores omitidos (--limit)`);
