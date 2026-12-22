// The Sudoku board as plain data. Cells are numbered 0-80 in reading order, and a set of candidate
// digits is a 9-bit mask (bit 0 = digit 1), which keeps the tactic finders fast enough to run on
// every move. No React and no DOM here: the library build script runs this file under Node.

export const CELLS = Array.from({ length: 81 }, (_, i) => i);
export const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const ALL = 0x1ff;

export const rowOf = (cell) => Math.floor(cell / 9);
export const colOf = (cell) => cell % 9;
export const boxOf = (cell) => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);

// Units 0-8 are rows, 9-17 columns, 18-26 boxes.
export const UNITS = [
  ...DIGITS.map((_, r) => CELLS.filter((cell) => rowOf(cell) === r)),
  ...DIGITS.map((_, c) => CELLS.filter((cell) => colOf(cell) === c)),
  ...DIGITS.map((_, b) => CELLS.filter((cell) => boxOf(cell) === b)),
];
export const unitsOf = (cell) => [rowOf(cell), 9 + colOf(cell), 18 + boxOf(cell)];

export const PEERS = CELLS.map((cell) => {
  const seen = new Set(unitsOf(cell).flatMap((unit) => UNITS[unit]));
  seen.delete(cell);
  return [...seen];
});
const PEER_SETS = PEERS.map((peers) => new Set(peers));
export const sees = (a, b) => PEER_SETS[a].has(b);

export const bit = (digit) => 1 << (digit - 1);
export const has = (mask, digit) => (mask & bit(digit)) !== 0;
export const digitsIn = (mask) => DIGITS.filter((digit) => has(mask, digit));
export const countDigits = (mask) => {
  let n = 0;
  for (let rest = mask; rest; rest &= rest - 1) n += 1;
  return n;
};

const BOX_NAMES = [
  'top left box', 'top middle box', 'top right box',
  'middle left box', 'center box', 'middle right box',
  'bottom left box', 'bottom middle box', 'bottom right box',
];
export const cellName = (cell) => `R${rowOf(cell) + 1}C${colOf(cell) + 1}`;
export const unitName = (unit) => {
  if (unit < 9) return `row ${unit + 1}`;
  if (unit < 18) return `column ${unit - 8}`;
  return `the ${BOX_NAMES[unit - 18]}`;
};

/** Join words the way a person would: "a", "a and b", "a, b and c". */
export function listWords(words, conjunction = 'and') {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${conjunction} ${words[words.length - 1]}`;
}

/** Parse an 81-character puzzle string; anything that is not 1-9 is an empty cell. */
export const parseGrid = (text) => Array.from(text, (ch) => (ch >= '1' && ch <= '9' ? Number(ch) : 0));
export const gridToString = (values) => values.join('');

/** Candidate masks for every empty cell, minus any `struck` (already crossed out) digits. */
export function computeCandidates(values, struck) {
  return CELLS.map((cell) => {
    if (values[cell]) return 0;
    let mask = ALL;
    for (const peer of PEERS[cell]) if (values[peer]) mask &= ~bit(values[peer]);
    return struck ? mask & ~struck[cell] : mask;
  });
}

/** Cells holding a digit that is repeated in one of their units. */
export function findConflicts(values) {
  return new Set(CELLS.filter((cell) => values[cell] && PEERS[cell].some((peer) => values[peer] === values[cell])));
}

/** Backtracking search for up to `limit` solutions. Two found means the puzzle is not unique. */
export function solveAll(values, limit = 2, shuffle = (digits) => digits) {
  const solutions = [];
  const search = (grid, cands) => {
    let best = -1;
    let bestCount = 10;
    for (const cell of CELLS) {
      if (grid[cell]) continue;
      const count = countDigits(cands[cell]);
      if (count === 0) return;
      if (count < bestCount) {
        best = cell;
        bestCount = count;
        if (count === 1) break;
      }
    }
    if (best === -1) {
      solutions.push(grid);
      return;
    }
    for (const digit of shuffle(digitsIn(cands[best]))) {
      const nextGrid = grid.slice();
      const nextCands = cands.slice();
      nextGrid[best] = digit;
      nextCands[best] = 0;
      for (const peer of PEERS[best]) nextCands[peer] &= ~bit(digit);
      search(nextGrid, nextCands);
      if (solutions.length >= limit) return;
    }
  };
  if (findConflicts(values).size === 0) search(values.slice(), computeCandidates(values));
  return solutions;
}
