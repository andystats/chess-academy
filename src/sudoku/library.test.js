import { computeCandidates, parseGrid, solveAll } from './grid.js';
import { LEVELS, TACTICS, levelForTactics } from './guide.js';
import { PUZZLES, getPuzzle, lessonPositions, puzzleAfter, puzzlesAt } from './library.js';
import { findMoves, solveWithTactics } from './tactics.js';

describe('sudoku library', () => {
  it('has a full shelf at every level and no repeats', () => {
    for (const { id } of LEVELS) expect(puzzlesAt(id)).toHaveLength(60);
    expect(new Set(PUZZLES.map(({ grid }) => grid)).size).toBe(PUZZLES.length);
  });

  it('moves along the shelf for a new puzzle instead of bouncing between two', () => {
    expect(puzzleAfter(getPuzzle('easy-1')).id).toBe('easy-2');
    expect(puzzleAfter(getPuzzle('easy-2')).id).toBe('easy-3');
    expect(puzzleAfter(getPuzzle('easy-60')).id).toBe('easy-1');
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
