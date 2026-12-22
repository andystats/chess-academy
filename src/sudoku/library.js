// Read access to the generated puzzle library. Puzzle ids are `${level}-${number}`, from 1, and the
// number is also the day the puzzle comes out (see daily.js). Later days stay out of reach.

import library from './library.json';
import { releasedCount, todayNumber } from './daily.js';
import { CELLS, parseGrid } from './grid.js';
import { puzzleStatus } from './saves.js';

export const PUZZLES = Object.entries(library.puzzles).flatMap(([level, shelf]) =>
  shelf.map(({ grid, needs }, i) => ({ id: `${level}-${i + 1}`, level, number: i + 1, grid, needs })));
const LEVEL_IDS = Object.keys(library.puzzles);
const SHELF_SIZE = library.puzzles.easy.length;

export const today = () => todayNumber(SHELF_SIZE);
export const daysOut = () => releasedCount(SHELF_SIZE);

export function getPuzzle(id) {
  const puzzle = PUZZLES.find((candidate) => candidate.id === id);
  return puzzle && puzzle.number <= daysOut() ? puzzle : null;
}

/** The day's puzzles, one per level, easiest first. */
export const puzzlesOn = (number) => LEVEL_IDS.map((level) => getPuzzle(`${level}-${number}`));

/** What to play next: a harder one from the same day, else the latest untouched one at this level. */
export function puzzleAfter(current) {
  const isNew = (puzzle) => puzzleStatus(puzzle) === 'new';
  const harder = puzzlesOn(current.number).slice(LEVEL_IDS.indexOf(current.level) + 1);
  const shelf = PUZZLES.filter(({ level, number }) => level === current.level && number <= daysOut()).reverse();
  const older = shelf.filter(({ number }) => number < current.number);
  return harder.find(isNew) ?? older.find(isNew) ?? shelf.find((puzzle) => isNew(puzzle) && puzzle.id !== current.id) ?? older[0] ?? shelf[0];
}

/** A puzzle to practice a tactic on: one already started, else the latest untouched one. */
export function puzzleNeeding(tactic) {
  const shelf = PUZZLES.filter(({ needs, number }) => needs.includes(tactic) && number <= daysOut()).reverse();
  const find = (status) => shelf.find((puzzle) => puzzleStatus(puzzle) === status);
  return find('started') ?? find('new') ?? shelf[0] ?? getPuzzle(`easy-${today()}`);
}

/** Practice positions for a tactic: the worked example first, then the drills. */
export const lessonPositions = (tactic) => library.lessons[tactic].map(({ grid, struck }) => {
  const masks = CELLS.map(() => 0);
  for (const [cell, mask] of struck) masks[cell] = mask;
  return { values: parseGrid(grid), struck: masks };
});
