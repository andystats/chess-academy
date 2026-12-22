import { CELLS, computeCandidates, has } from './grid.js';
import { createGame, findMistakes, gameReducer, isSolved, shownMarks } from './game.js';
import { getPuzzle } from './library.js';

const play = (game, ...actions) => actions.reduce(gameReducer, game);

describe('sudoku game', () => {
  const start = createGame(getPuzzle('medium-1'));
  const cell = start.givens.indexOf(0);
  const given = start.givens.findIndex(Boolean);
  const right = start.solution[cell];
  const wrong = (right % 9) + 1;

  it('enters, toggles off and undoes a number, but never touches a given', () => {
    const entered = play(start, { type: 'enter', cell, digit: right });
    expect(entered.values[cell]).toBe(right);
    expect(play(entered, { type: 'enter', cell, digit: right }).values[cell]).toBe(0);
    expect(play(entered, { type: 'undo' }).values[cell]).toBe(0);
    expect(play(start, { type: 'enter', cell: given, digit: 1 })).toBe(start);
  });

  it('keeps manual marks and auto candidates apart', () => {
    const marked = play(start, { type: 'mark', cell, digit: right });
    expect(has(shownMarks(marked)[cell], right)).toBe(true);
    const auto = play(marked, { type: 'toggle-auto' }, { type: 'mark', cell, digit: right });
    expect(has(shownMarks(auto)[cell], right)).toBe(false);
    expect(has(shownMarks(play(auto, { type: 'toggle-auto' }))[cell], right)).toBe(true);
  });

  it('checks, counts crossed-out answers as mistakes, and can clear them all', () => {
    const bad = play(start, { type: 'enter', cell, digit: wrong }, { type: 'check', cells: CELLS });
    expect(bad.wrong).toEqual([cell]);
    expect(findMistakes(bad)).toEqual([cell]);
    expect(findMistakes(play(bad, { type: 'fix-mistakes' }))).toEqual([]);

    const struck = play(start, { type: 'toggle-auto' }, { type: 'mark', cell, digit: right });
    expect(findMistakes(struck)).toEqual([cell]);
    expect(play(struck, { type: 'check', cells: CELLS }).wrong).toEqual([cell]);
    const fixed = play(struck, { type: 'fix-mistakes' });
    expect(has(computeCandidates(fixed.values, fixed.struck)[cell], right)).toBe(true);
  });

  it('turns on auto candidates when the coach crosses something out', () => {
    const move = { tactic: 'locked', eliminate: [{ cell, digit: wrong }] };
    const next = play(start, { type: 'apply', move });
    expect(next.auto).toBe(true);
    expect(has(next.struck[cell], wrong)).toBe(true);
  });

  it('reveals the whole puzzle and resets it', () => {
    const revealed = play(start, { type: 'reveal', cells: CELLS });
    expect(isSolved(revealed)).toBe(true);
    expect(play(revealed, { type: 'enter', cell, digit: wrong })).toBe(revealed);
    expect(play(revealed, { type: 'reset' }).values).toEqual(start.givens);
  });
});
