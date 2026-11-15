// `pnpm days -- --days 30 --seed 7 [--summary] [--player farmer|walker]`: N días headless con el jugador scripteado.
// Sin --summary imprime una línea por día; con --summary solo el resumen final.
import { CONTENT } from '@barbecho/content';
import { hashWorld } from '@barbecho/sim';
import { checkInvariants, createInvariantState, observeEvents } from '../../../tests/sim/invariants';
import { playerScript, PLAYERS, type PlayerName } from '../../../tests/sim/scripted-player';
import { parseRunArgs } from './args';
import { percentile, simulate } from './simulate';

const { days, seed, flags } = parseRunArgs(process.argv.slice(2), {
  summary: { type: 'boolean' },
  player: { type: 'string' },
});
const ticksPerDay = CONTENT.config.ticksPerDay;
const player = (flags['player'] ?? 'farmer') as PlayerName;
if (!PLAYERS.includes(player)) throw new Error(`--player debe ser ${PLAYERS.join(' | ')}`);
const tickMs = new Float64Array(days * ticksPerDay);
const eventsByType = new Map<string, number>();
const failures: string[] = [];
const invariantState = createInvariantState();
let t = 0;

const fmt = (n: number): string => n.toFixed(2);

const world = simulate({
  seed,
  days,
  content: CONTENT,
  script: playerScript(player, CONTENT),
  onTick: (_w, events, ms) => {
    tickMs[t++] = ms;
    observeEvents(events, invariantState);
    for (const e of events) eventsByType.set(e.type, (eventsByType.get(e.type) ?? 0) + 1);
  },
  onDay: (w, day) => {
    const found = checkInvariants(w, invariantState);
    failures.push(...found);
    if (flags['summary'] !== true) {
      const status = found.length === 0 ? 'ok' : `${found.length} invariantes rotos`;
      console.log(`día ${day} · hash ${hashWorld(w)} · jugador (${fmt(w.player.x)}, ${fmt(w.player.y)}) · ${status}`);
    }
  },
});

const totalMs = tickMs.reduce((a, b) => a + b, 0);
const events = [...eventsByType].sort((a, b) => b[1] - a[1]).map(([type, n]) => `${type} ${n}`);
console.log(`run-days · seed ${seed} · ${days} ${days === 1 ? 'día' : 'días'} · ${world.tick} ticks`);
console.log(`  hash         ${hashWorld(world)}`);
console.log(
  `  tick ms      p50 ${percentile(tickMs, 0.5).toFixed(4)} · p95 ${percentile(tickMs, 0.95).toFixed(4)} · total ${totalMs.toFixed(0)}`,
);
console.log(`  jugador      (${fmt(world.player.x)}, ${fmt(world.player.y)})`);
console.log(`  eventos      ${events.length === 0 ? 'ninguno' : events.join(' · ')}`);
console.log(`  invariantes  ${failures.length === 0 ? 'ok' : `${failures.length} rotos`}`);
for (const f of failures.slice(0, 5)) console.log(`    ${f}`);
if (failures.length > 0) process.exit(1);
