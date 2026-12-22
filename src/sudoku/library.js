// Read access to the generated puzzle library. Puzzle ids are `${level}-${number}`, from 1.

import library from './library.json';
import { CELLS, parseGrid } from './grid.js';
import { puzzleStatus } from './saves.js';

export const PUZZLES = Object.entries(library.puzzles).flatMap(([level, shelf]) =>
  shelf.map(({ grid, needs }, i) => ({ id: `${level}-${i + 1}`, level, number: i + 1, grid, needs })));

export const getPuzzle = (id) => PUZZLES.find((puzzle) => puzzle.id === id) ?? null;
export const puzzlesAt = (level) => PUZZLES.filter((puzzle) => puzzle.level === level);

/** The puzzle to hand someone: one they started, else an unsolved one, else the first again. */
export function nextPuzzle(filter) {
  const shelf = PUZZLES.filter(filter);
  const find = (status) => shelf.find((puzzle) => puzzleStatus(puzzle) === status);
  return find('started') ?? find('new') ?? shelf[0];
}

/** "New puzzle": the next untouched one on the same shelf, wrapping around at the end. */
export function puzzleAfter(current) {
  const shelf = puzzlesAt(current.level);
  const rest = [...shelf.slice(current.number), ...shelf.slice(0, current.number - 1)];
  return rest.find((puzzle) => puzzleStatus(puzzle) === 'new') ?? rest[0];
}

/** Practice positions for a tactic: the worked example first, then the drills. */
export const lessonPositions = (tactic) => library.lessons[tactic].map(({ grid, struck }) => {
  const masks = CELLS.map(() => 0);
  for (const [cell, mask] of struck) masks[cell] = mask;
  return { values: parseGrid(grid), struck: masks };
});
