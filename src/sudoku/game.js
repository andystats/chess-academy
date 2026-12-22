// The rules of playing a puzzle, as a pure reducer: entering numbers, pencil marks, undo, and the
// check / reveal helpers.
//
// Pencil marks come in two kinds. `manual` holds marks the player writes. With auto candidates on,
// the marks are computed from the board and `struck` records the ones crossed out since. The coach
// reasons from the auto marks, because a player's own marks may be deliberately partial.

import { CELLS, bit, computeCandidates, has, parseGrid, solveAll } from './grid.js';
import { applyMove } from './tactics.js';

const MAX_UNDO = 300;
const emptyMasks = () => CELLS.map(() => 0);

export function createGame({ grid }, save) {
  const givens = parseGrid(grid);
  return {
    givens,
    solution: solveAll(givens, 1)[0],
    values: save?.values ?? givens,
    manual: save?.manual ?? emptyMasks(),
    struck: save?.struck ?? emptyMasks(),
    auto: save?.auto ?? false,
    wrong: save?.wrong ?? [],
    revealed: save?.revealed ?? [],
    helped: save?.helped ?? false,
    past: [],
  };
}

/** The part of a game worth saving. */
export const toSave = ({ values, manual, struck, auto, wrong, revealed, helped }) =>
  ({ values, manual, struck, auto, wrong, revealed, helped });

export const isSolved = ({ values, solution }) => values.every((value, cell) => value === solution[cell]);
export const isLocked = ({ givens, revealed }, cell) => givens[cell] !== 0 || revealed.includes(cell);

/** Filled cells that are wrong, and empty cells whose right answer has been crossed out. */
export function findMistakes({ values, struck, solution }) {
  return CELLS.filter((cell) => (values[cell] ? values[cell] !== solution[cell] : has(struck[cell], solution[cell])));
}

export const shownMarks = ({ values, manual, struck, auto }) =>
  (auto ? computeCandidates(values, struck) : manual.map((mask, cell) => (values[cell] ? 0 : mask)));

const replaceAt = (list, index, value) => list.map((item, i) => (i === index ? value : item));

function edit(game, changes) {
  const { values, manual, struck, auto, wrong, revealed } = game;
  return { ...game, ...changes, past: [...game.past, { values, manual, struck, auto, wrong, revealed }].slice(-MAX_UNDO) };
}

function setValue(game, cell, digit) {
  return edit(game, { values: replaceAt(game.values, cell, digit), wrong: game.wrong.filter((c) => c !== cell) });
}

function check(game, cells) {
  const wrong = findMistakes(game).filter((cell) => cells.includes(cell));
  return { ...game, wrong: [...new Set([...game.wrong, ...wrong])], helped: true };
}

function reveal(game, cells) {
  const targets = cells.filter((cell) => !isLocked(game, cell));
  if (targets.length === 0) return game;
  return edit(game, {
    values: game.values.map((value, cell) => (targets.includes(cell) ? game.solution[cell] : value)),
    revealed: [...game.revealed, ...targets],
    wrong: game.wrong.filter((cell) => !targets.includes(cell)),
    helped: true,
  });
}

export function gameReducer(game, action) {
  const { cell, digit } = action;
  switch (action.type) {
    case 'enter':
      if (isLocked(game, cell)) return game;
      // With right/wrong colors on, every entry is a check, so it counts as help.
      return { ...setValue(game, cell, game.values[cell] === digit ? 0 : digit), helped: game.helped || Boolean(action.graded) };
    case 'mark': {
      if (isLocked(game, cell) || game.values[cell]) return game;
      if (!game.auto) return edit(game, { manual: replaceAt(game.manual, cell, game.manual[cell] ^ bit(digit)) });
      if (!has(computeCandidates(game.values)[cell], digit)) return game;
      return edit(game, { struck: replaceAt(game.struck, cell, game.struck[cell] ^ bit(digit)), wrong: game.wrong.filter((c) => c !== cell) });
    }
    case 'erase':
      if (isLocked(game, cell)) return game;
      if (game.values[cell]) return setValue(game, cell, 0);
      if (game.auto) return game;
      return game.manual[cell] ? edit(game, { manual: replaceAt(game.manual, cell, 0) }) : game;
    case 'toggle-auto':
      return edit(game, { auto: !game.auto });
    case 'apply': {
      // Crossing out marks only means something when the marks are visible.
      const auto = game.auto || Boolean(action.move.eliminate);
      return { ...edit(game, { ...applyMove(game.values, game.struck, action.move), auto }), helped: true };
    }
    case 'check':
      return check(game, action.cells);
    case 'reveal':
      return reveal(game, action.cells);
    case 'fix-mistakes': {
      const mistakes = findMistakes(game);
      return {
        ...edit(game, {
          values: game.values.map((value, c) => (mistakes.includes(c) ? 0 : value)),
          // Give the true digit back in every cell: clearing a wrong value can expose an old strike.
          struck: game.struck.map((mask, c) => mask & ~bit(game.solution[c])),
          wrong: [],
        }),
        helped: true,
      };
    }
    case 'undo': {
      if (game.past.length === 0) return game;
      return { ...game, ...game.past[game.past.length - 1], past: game.past.slice(0, -1) };
    }
    case 'reset':
      return { ...game, values: game.givens, manual: emptyMasks(), struck: emptyMasks(), wrong: [], revealed: [], helped: false, past: [] };
    default:
      return game;
  }
}
