import { UNITS, computeCandidates, findConflicts, gridToString, has, parseGrid, solveAll, unitName } from './grid.js';
import { TACTIC_ORDER, findMoves, nextMove, solveWithTactics } from './tactics.js';

// Famous puzzles built to defeat human-style solvers, plus an ordinary newspaper one.
const PUZZLES = {
  newspaper: '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
  inkala2010: '005300000800000020070010500400005300010070006003200080060500009004000030000009700',
  inkala2012: '800000000003600000070090200050007000000045700000100030001000068008500010090000400',
  goldenNugget: '000000039000001005003050800008090006070002000100400000009080050020000600400700000',
  easterMonster: '100000002090400050006000700050903000000070000000850040700000600030009080002000001',
};

describe('sudoku tactics', () => {
  it.each(Object.entries(PUZZLES))('solves %s without ever making a false step', (_, text) => {
    const start = parseGrid(text);
    const solutions = solveAll(start);
    expect(solutions).toHaveLength(1);
    const [solution] = solutions;

    const result = solveWithTactics(start, ({ move }) => {
      for (const { cell, digit } of move.place ?? []) expect(solution[cell]).toBe(digit);
      for (const { cell, digit } of move.eliminate ?? []) expect(solution[cell]).not.toBe(digit);
    });
    expect(result.solved).toBe(true);
    expect(gridToString(result.values)).toBe(gridToString(solution));
  }, 60000);

  // Checks every instance each finder reports, not just the first one the coach would show.
  describe('every reported instance', () => {
    const positions = [];
    beforeAll(() => {
      for (const text of Object.values(PUZZLES)) {
        const start = parseGrid(text);
        const [solution] = solveAll(start);
        let seen = 0;
        solveWithTactics(start, ({ values, cands }) => {
          if (seen % 5 === 0) positions.push({ values, cands, solution });
          seen += 1;
        });
      }
    }, 60000);

    it.each(TACTIC_ORDER)('%s is a true deduction with a complete explanation', (tactic) => {
      const sample = tactic === 'what-if' ? positions.filter((_, i) => i % 10 === 0) : positions;
      const moves = sample.flatMap(({ values, cands, solution }) =>
        findMoves(tactic, values, cands).map((move) => ({ move, cands, solution })));
      expect(moves.length).toBeGreaterThan(0);
      const wrong = moves.filter(({ move, cands, solution }) =>
        (move.place ?? []).some(({ cell, digit }) => solution[cell] !== digit)
        || (move.eliminate ?? []).some(({ cell, digit }) => solution[cell] === digit || !has(cands[cell], digit))
        || move.stages.some((stage) => !stage.text || /undefined|NaN/.test(stage.text)));
      expect(wrong).toEqual([]);
    }, 60000);
  });

  it('names the unit where a chain link really is the only other spot', () => {
    const cands = computeCandidates(parseGrid(PUZZLES.newspaper));
    const claims = findMoves('chain', parseGrid(PUZZLES.newspaper), cands).flatMap(({ stages }) =>
      stages.flatMap(({ text }) => [...text.matchAll(/is (\d), the only other spot in ([^.]+)\./g)]));
    expect(claims.length).toBeGreaterThan(0);
    for (const [, digit, name] of claims) {
      const unit = UNITS.find((_, i) => unitName(i) === name);
      expect(unit.filter((cell) => has(cands[cell], Number(digit)))).toHaveLength(2);
    }
  });

  it('finds nothing to do on a finished board', () => {
    const [solution] = solveAll(parseGrid(PUZZLES.newspaper));
    expect(nextMove(solution, computeCandidates(solution))).toBeNull();
  });

  it('flags every cell in a conflict', () => {
    const values = parseGrid(`55${'0'.repeat(79)}`);
    expect([...findConflicts(values)]).toEqual([0, 1]);
    expect(solveAll(values)).toEqual([]);
  });
});
