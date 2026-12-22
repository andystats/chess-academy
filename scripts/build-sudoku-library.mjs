#!/usr/bin/env node
// Generates src/sudoku/library.json: the puzzle library and the practice positions for each
// tactic. Every puzzle is made here from a seeded random grid, has exactly one solution, and is
// graded by the same solver that powers the coach. The seed makes the output reproducible.
//
// Puzzle N on each shelf is the daily puzzle for day N, so the script only ever appends: puzzles and
// lessons that are already published stay exactly as they are. To add more days, raise PER_LEVEL.
//
// Run: npm run build-sudoku

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { CELLS, gridToString, solveAll } from '../src/sudoku/grid.js';
import { LEVELS, levelForTactics } from '../src/sudoku/guide.js';
import { TACTIC_ORDER, findMoves, solveWithTactics } from '../src/sudoku/tactics.js';

const PER_LEVEL = 434; // through 31 December 2027 (see src/sudoku/daily.js)
const SEED = 20261222;
// What-if puzzles are rare in the wild, so hold a share of the expert places for them.
const WHAT_IF_SHARE = 0.13;
// Easy puzzles keep more clues; the others are thinned as far as they will go.
const EASY_CLUES = [36, 40];

// Which patterns each tactic's lesson should show, in order: the worked example, then the drills.
const LESSON_PLANS = {
  'last-cell': ['Last cell', 'Last cell', 'Last cell', 'Last cell'],
  'only-spot': ['Only spot', 'Only spot', 'Only spot', 'Only spot'],
  'only-number': ['Only number', 'Only number', 'Only number', 'Only number'],
  locked: ['Locked line', 'Locked line', 'Locked line', 'Locked line'],
  'naked-set': ['Naked pair', 'Naked pair', 'Naked pair', 'Naked triple'],
  'hidden-set': ['Hidden pair', 'Hidden pair', 'Hidden pair', 'Hidden triple'],
  'x-wing': ['X-Wing', 'X-Wing', 'X-Wing', 'Swordfish'],
  'xy-wing': ['XY-Wing', 'XY-Wing', 'XY-Wing', 'XY-Wing'],
  chain: ['Chain of 3', 'Chain of 3', 'Chain of 5', 'Chain of 5'],
  'what-if': ['What if', 'What if', 'What if', 'What if'],
};

const LIBRARY = new URL('../src/sudoku/library.json', import.meta.url);
const published = existsSync(LIBRARY) ? JSON.parse(readFileSync(LIBRARY, 'utf8')) : null;
const publishedCount = published ? published.puzzles.easy.length : 0;
const batchSize = PER_LEVEL - publishedCount;
const publishedGrids = new Set(Object.values(published?.puzzles ?? {}).flat().map(({ grid }) => grid));
const whatIfPlaces = Math.round(batchSize * WHAT_IF_SHARE);

let state = SEED + publishedCount;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Remove clues in half-turn-symmetric pairs, keeping the solution unique, down to `minClues`. */
function carve(solution, minClues) {
  const values = solution.slice();
  let clues = 81;
  for (const cell of shuffle(CELLS.slice(0, 41))) {
    const pair = [...new Set([cell, 80 - cell])];
    if (clues - pair.length < minClues) continue;
    const kept = pair.map((c) => values[c]);
    pair.forEach((c) => { values[c] = 0; });
    if (solveAll(values).length === 1) clues -= pair.length;
    else pair.forEach((c, i) => { values[c] = kept[i]; });
  }
  return values;
}

const shelves = Object.fromEntries(LEVELS.map(({ id }) => [id, []]));
const samples = Object.fromEntries(TACTIC_ORDER.map((id) => [id, []]));
const isFull = () => Object.values(shelves).every((shelf) => shelf.length >= batchSize);
const planFor = (tactic, title) => LESSON_PLANS[tactic].filter((name) => name === title).length;

// Lower is a cleaner teaching position. Null means "do not use it".
function sampleCost(tactic, { values, struck, cands, move }) {
  const instance = move.tactic === tactic ? move : findMoves(tactic, values, cands)[0];
  if (!instance) return null;
  const struckCount = struck.filter(Boolean).length;
  const filled = values.filter(Boolean).length;
  switch (tactic) {
    case 'last-cell':
      return { instance, cost: Math.abs(filled - 50) };
    case 'only-spot':
      return { instance, cost: struckCount * 100 + Math.abs(filled - 32) };
    case 'only-number':
      return { instance, cost: struckCount * 100 + Math.abs(filled - 40) };
    case 'chain':
      return { instance, title: `Chain of ${instance.length}`, cost: struckCount };
    case 'what-if':
      return { instance, cost: Math.abs(instance.length - 5) * 10 + struckCount };
    default:
      return { instance, cost: struckCount * 2 + instance.eliminate.length };
  }
}

let attempts = 0;
while (!isFull() || (!published && TACTIC_ORDER.some((id) => LESSON_PLANS[id].some((title) => samples[id].filter((s) => s.title === title).length < 3 * planFor(id, title))))) {
  attempts += 1;
  const [solution] = solveAll(CELLS.map(() => 0), 1, shuffle);
  const wantEasy = shelves.easy.length < batchSize && attempts % 4 === 0;
  const puzzle = carve(solution, wantEasy ? EASY_CLUES[0] + Math.floor(random() * (EASY_CLUES[1] - EASY_CLUES[0] + 1)) : 22);

  const best = {};
  const { solved, used } = solveWithTactics(puzzle, (position) => {
    for (const tactic of TACTIC_ORDER) {
      // Pattern tactics are only taught where nothing simpler works, so the lesson has a point.
      const isBasic = ['last-cell', 'only-spot'].includes(tactic);
      if (!isBasic && position.move.tactic !== tactic) continue;
      const scored = sampleCost(tactic, position);
      if (!scored) continue;
      const title = scored.title ?? scored.instance.title;
      const key = `${tactic}:${title}`;
      if (!best[key] || scored.cost < best[key].cost) {
        best[key] = { tactic, title, cost: scored.cost, values: position.values, struck: position.struck };
      }
    }
  });
  if (!solved) throw new Error(`Tactics stalled on ${gridToString(puzzle)}`);
  for (const { tactic, ...sample } of Object.values(best)) samples[tactic].push(sample);

  const level = levelForTactics(used);
  if (level === 'easy' && !wantEasy) continue; // thin easy puzzles are a slog, not a warm-up
  const reserved = level === 'expert' && !used.includes('what-if')
    ? Math.max(0, whatIfPlaces - shelves.expert.filter(({ needs }) => needs.includes('what-if')).length)
    : 0;
  if (shelves[level].length < batchSize - reserved && !publishedGrids.has(gridToString(puzzle))) {
    shelves[level].push({ grid: gridToString(puzzle), needs: used.filter((id) => levelForTactics([id]) !== 'easy') });
  }
}

const clueCount = ({ grid }) => 81 - (grid.match(/0/g)?.length ?? 0);
// Shuffled, because the rarer kinds finish last and would otherwise bunch up on the final days.
for (const id of Object.keys(shelves)) shelves[id] = [...(published?.puzzles[id] ?? []), ...shuffle(shelves[id])];

const lessons = published?.lessons ?? Object.fromEntries(TACTIC_ORDER.map((tactic) => {
  const pool = samples[tactic].sort((a, b) => a.cost - b.cost);
  return [tactic, LESSON_PLANS[tactic].map((title) => {
    const [picked] = pool.splice(pool.findIndex((sample) => sample.title === title), 1);
    return {
      grid: gridToString(picked.values),
      struck: picked.struck.flatMap((mask, cell) => (mask ? [[cell, mask]] : [])),
    };
  })];
}));

// One line per entry keeps the diff readable without pretty-printing every array.
const lines = (items) => items.map((item) => `    ${JSON.stringify(item)}`).join(',\n');
const section = (groups) => Object.entries(groups).map(([id, items]) => `  ${JSON.stringify(id)}: [\n${lines(items)}\n  ]`).join(',\n');
writeFileSync(
  LIBRARY,
  `{"puzzles": {\n${section(shelves)}\n},\n"lessons": {\n${section(lessons)}\n}}\n`,
);

for (const { id } of LEVELS) {
  const clues = shelves[id].map(clueCount);
  console.log(`${id}: ${shelves[id].length} puzzles, ${Math.min(...clues)}-${Math.max(...clues)} clues`);
}
for (const id of TACTIC_ORDER) console.log(`${id}: in ${Object.values(shelves).flat().filter((p) => p.needs.includes(id)).length} puzzles`);
console.log(`${attempts} grids tried`);
