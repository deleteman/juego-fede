// `pnpm chronicle -- --days 3 --seed 7 [--type probe.hit] [--limit 200]`: vuelca los eventos con su causa.
import { CONTENT } from '@barbecho/content';
import type { SimEvent } from '@barbecho/sim';
import { scriptedPlayer } from '../../../tests/sim/scripted-player';
import { parseRunArgs } from './args';
import { formatChronicle } from './chronicle-format';
import { simulate } from './simulate';

const { days, seed, flags } = parseRunArgs(process.argv.slice(2), {
  type: { type: 'string' },
  limit: { type: 'string' },
});
const limit = Number(flags['limit'] ?? 200);
const only = typeof flags['type'] === 'string' ? flags['type'] : null;
const ticksPerDay = CONTENT.config.ticksPerDay;
const events: SimEvent[] = [];

simulate({
  seed,
  days,
  content: CONTENT,
  script: scriptedPlayer(ticksPerDay),
  // Se guardan todos para resolver causas; el filtro y el límite se aplican al imprimir.
  onTick: (_w, tickEvents) => {
    for (const e of tickEvents) events.push(e);
  },
});

const shown = only === null ? events : events.filter((e) => e.type === only);
const lines = formatChronicle(events, ticksPerDay).filter((_, i) => only === null || events[i]?.type === only);
console.log(`crónica · seed ${seed} · ${days} ${days === 1 ? 'día' : 'días'} · ${shown.length} eventos`);
if (lines.length === 0) console.log('  (sin eventos: ningún sistema emite todavía)');
for (const line of lines.slice(-limit)) console.log(`  ${line}`);
if (lines.length > limit) console.log(`  … ${lines.length - limit} anteriores omitidos (--limit)`);
