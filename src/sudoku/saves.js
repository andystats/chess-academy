// Sudoku progress in localStorage. Same rule as src/online/localSnapshot.js: never throw, because
// storage can be blocked in private mode and the game should still play.

const NS = 'chess-academy:sudoku';
const GRADING_KEY = `${NS}:show-right-wrong`;
const LESSONS_KEY = `${NS}:lessons`;
const saveKey = (puzzleId) => `${NS}:game:${puzzleId}`;

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode / disabled), degrade silently */
  }
}

/** The saved game for a puzzle, or null. Saves from a regenerated library do not match and are ignored. */
export function loadGame(puzzle) {
  const save = read(saveKey(puzzle.id));
  return save?.grid === puzzle.grid && Array.isArray(save.values) && save.values.length === 81 ? save : null;
}

export const saveGame = (puzzle, game) => write(saveKey(puzzle.id), { ...game, grid: puzzle.grid });

/** 'solved', 'started' or 'new', for the library shelves. */
export function puzzleStatus(puzzle) {
  const save = loadGame(puzzle);
  if (!save) return 'new';
  return save.solved ? 'solved' : 'started';
}

/** Whether numbers turn green or red as they go in. A preference, so it carries across puzzles. */
export const loadGrading = () => read(GRADING_KEY) === true;
export const saveGrading = (on) => write(GRADING_KEY, on);

export function loadLessonsDone() {
  const done = read(LESSONS_KEY);
  return Array.isArray(done) ? done : [];
}

export function markLessonDone(tactic) {
  write(LESSONS_KEY, [...new Set([...loadLessonsDone(), tactic])]);
}
