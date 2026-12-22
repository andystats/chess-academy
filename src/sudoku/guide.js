// The curriculum: ten tactics in four steps, simplest first. Together they finish any Sudoku that
// has exactly one solution. The first nine are patterns; the tenth is a proof by contradiction,
// and it is the one that makes the set complete.

import { TACTIC_ORDER } from './tactics.js';

export const LEVELS = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'expert', label: 'Expert' },
];

const GUIDES = {
  'last-cell': {
    name: 'Last cell',
    level: 'easy',
    intro: 'Every row, column and box holds each number from 1 to 9 once. When eight are in, the ninth is free.',
    tip: 'Every time you place a number, glance at its row, column and box. You may have just made another one.',
  },
  'only-spot': {
    name: 'Only spot',
    level: 'easy',
    intro: 'Pick a number and a box. Every copy of that number already on the board covers its whole row and column. If all but one cell is covered, you have found its home. Books call this a hidden single.',
    tip: 'Start with the numbers that appear most often. They cover the most ground.',
  },
  'only-number': {
    name: 'Only number',
    level: 'easy',
    intro: 'This is the same idea turned around. Pick a cell instead of a number, and count what its row, column and box already use. If eight numbers are gone, the ninth goes in. Books call this a naked single.',
    tip: 'Look where a crowded row crosses a crowded column.',
  },
  locked: {
    name: 'Locked line',
    level: 'medium',
    intro: 'Sometimes you can\'t tell which cell a number goes in, but every option sits on the same line. That is enough to clear the number from the rest of that line. It works in both directions, box to line and line to box. Books call this a locked candidate.',
    tip: 'When a number has only two or three spots left in a box, check whether they line up.',
  },
  'naked-set': {
    name: 'Naked pairs and triples',
    level: 'medium',
    intro: 'If two cells in a row can only be 3 or 7, one is the 3 and the other is the 7. You don\'t know which, but nobody else in that row can have either. Three cells sharing three numbers work the same way.',
    tip: 'In a triple, no cell has to hold all three numbers. 1-2, 2-3 and 1-3 is a perfectly good triple.',
  },
  'hidden-set': {
    name: 'Hidden pairs and triples',
    level: 'medium',
    intro: 'Here the clue is in the numbers. If 4 and 9 can only go in the same two cells of a box, those cells are taken. Any other pencil marks in them are clutter.',
    tip: 'These hide in busy cells. Count the numbers with few spots, not the cells with few numbers.',
  },
  'x-wing': {
    name: 'X-Wing',
    level: 'hard',
    intro: 'Follow one number. If two rows each have only two spots for it, and those spots share the same two columns, they form a rectangle. The number must sit on opposite corners, so both columns are used up. With three rows and three columns it is called a Swordfish.',
    tip: 'Work on one number at a time and ignore everything else. It works with rows and columns swapped, too.',
  },
  'xy-wing': {
    name: 'XY-Wing',
    level: 'hard',
    intro: 'Find a cell with two numbers, X and Y. Then find two cells it sees: one with X and Z, the other with Y and Z. Whatever the pivot turns out to be, one of the wings becomes Z.',
    tip: 'List the cells that have exactly two pencil marks. The whole pattern lives there.',
  },
  chain: {
    name: 'Chain',
    level: 'expert',
    intro: 'Line up dominoes: if this is false, that must be true, so the next is false, and so on. When a chain starts false and ends true, at least one end is true. Anything that clashes with both ends can go. This one idea replaces a shelf of older tricks: Skyscraper, Two-String Kite, W-Wing, XY-Chain and coloring. On the board, a solid line means at least one end is true; a dashed line means both can\'t be.',
    tip: 'Good places to start are cells with two numbers, and numbers with two spots in a row, column or box.',
  },
  'what-if': {
    name: 'What if',
    level: 'expert',
    intro: 'The last resort. Suppose a pencil mark is true and follow what it forces. If the board breaks, the mark was false. A proper Sudoku has one solution, so every wrong mark breaks sooner or later. That is why no puzzle can hold out against the full set.',
    tip: 'This is a proof, not a guess: you only act when the idea fails. Use a light pencil.',
  },
};

export const TACTICS = TACTIC_ORDER.map((id) => ({ id, ...GUIDES[id] }));
export const getTactic = (id) => TACTICS.find((tactic) => tactic.id === id) ?? null;
export const levelIndex = (level) => LEVELS.findIndex(({ id }) => id === level);

/** The level a puzzle belongs to, given the tactics its simplest solution needs. */
export const levelForTactics = (used) =>
  LEVELS[Math.max(0, ...used.map((id) => levelIndex(GUIDES[id].level)))].id;
