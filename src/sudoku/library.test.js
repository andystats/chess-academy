import { formatDay, releasedCount, todayNumber } from './daily.js';
import { computeCandidates, parseGrid, solveAll } from './grid.js';
import { LEVELS, TACTICS, levelForTactics } from './guide.js';
import { daysOut, getPuzzle, lessonPositions, PUZZLES, puzzleAfter, puzzlesOn } from './library.js';
import { findMoves, solveWithTactics } from './tactics.js';

const puzzlesAt = (level) => PUZZLES.filter((puzzle) => puzzle.level === level);

describe('sudoku library', () => {
  it('has a full shelf at every level and no repeats', () => {
    for (const { id } of LEVELS) expect(puzzlesAt(id)).toHaveLength(434);
    expect(new Set(PUZZLES.map(({ grid }) => grid)).size).toBe(PUZZLES.length);
  });

  it('gives each local calendar day its own number, and starts over after the last', () => {
    const lateEvening = new Date(2026, 11, 22, 23, 59);
    expect(todayNumber(434, lateEvening)).toBe(60);
    expect(todayNumber(434, new Date(2026, 11, 23, 0, 1))).toBe(61);
    expect(formatDay(60, { month: 'long', day: 'numeric', year: 'numeric' })).toBe('December 22, 2026');
    expect(todayNumber(434, new Date(2027, 11, 31))).toBe(434);
    expect(todayNumber(434, new Date(2028, 0, 1))).toBe(1);
    expect(releasedCount(434, new Date(2028, 0, 1))).toBe(434);
  });

  it('keeps future days closed', () => {
    expect(getPuzzle(`easy-${daysOut()}`)).not.toBeNull();
    if (daysOut() < 434) expect(getPuzzle(`easy-${daysOut() + 1}`)).toBeNull();
  });

  it('moves up a level on the same day, then back through earlier days', () => {
    expect(puzzlesOn(5).map(({ id }) => id)).toEqual(['easy-5', 'medium-5', 'hard-5', 'expert-5']);
    expect(puzzleAfter(getPuzzle('easy-5')).id).toBe('medium-5');
    expect(puzzleAfter(getPuzzle('expert-5')).id).toBe('expert-4');
    expect(puzzleAfter(getPuzzle('expert-1')).id).toBe(`expert-${daysOut()}`);
  });

  // Fails if the tactics change without re-running `npm run build-sudoku`.
  it.each(LEVELS.map(({ id }) => id))('%s puzzles have one solution and still earn their grade', (level) => {
    for (const { grid, needs } of puzzlesAt(level)) {
      const start = parseGrid(grid);
      expect(solveAll(start)).toHaveLength(1);
      const { solved, used } = solveWithTactics(start);
      expect(solved).toBe(true);
      expect(levelForTactics(used)).toBe(level);
      expect(used.filter((tactic) => levelForTactics([tactic]) !== 'easy')).toEqual(needs);
    }
  }, 60000);

  it.each(TACTICS.map(({ id }) => id))('%s has an example and three tries that really use it', (tactic) => {
    const positions = lessonPositions(tactic);
    expect(positions).toHaveLength(4);
    for (const { values, struck } of positions) {
      expect(findMoves(tactic, values, computeCandidates(values, struck)).length).toBeGreaterThan(0);
    }
  });
});
