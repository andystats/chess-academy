// The coach's tactics. Every finder takes the board and its candidate masks and returns "moves":
//   { tactic, title, place?: [{cell, digit}], eliminate?: [{cell, digit}], stages: [...] }
// Each stage is one beat of the walkthrough: plain text plus what to light up on the board
// (units, cells by tone, candidate marks by tone, ghost digits, chain links). The words are built
// from the position itself, so there is no model in the loop and the coach cannot make things up.

import {
  CELLS, DIGITS, PEERS, UNITS, bit, cellName, colOf, computeCandidates, countDigits, digitsIn,
  has, listWords, rowOf, sees, unitName, unitsOf,
} from './grid.js';
import { findWhatIfs } from './whatIf.js';

const cellsWith = (cands, unit, digit) => UNITS[unit].filter((cell) => has(cands[cell], digit));
const openCells = (values, unit) => UNITS[unit].filter((cell) => !values[cell]);
const names = (cells, conjunction) => listWords(cells.map(cellName), conjunction);
const tone = (cells, value) => Object.fromEntries(cells.map((cell) => [cell, value]));
const marksFor = (pairs, value) => pairs.map((pair) => ({ ...pair, tone: value }));
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

function combinations(items, size) {
  if (size === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), size - 1).map((rest) => [item, ...rest]));
}

/** "Cross out 4 in R1C2 and R1C3, and 7 in R5C5", grouped by digit so long lists stay readable. */
function describeEliminations(eliminate) {
  const byDigit = new Map();
  for (const { cell, digit } of eliminate) byDigit.set(digit, [...(byDigit.get(digit) ?? []), cell]);
  return `Cross out ${[...byDigit].map(([digit, cells]) => `${digit} in ${names(cells)}`).join(', and ')}.`;
}

// Boxes first: that is where people look first, and the easiest place to see a single.
const UNIT_ORDER = [...Array.from({ length: 9 }, (_, i) => 18 + i), ...Array.from({ length: 18 }, (_, i) => i)];

function findLastCells(values, cands) {
  const moves = [];
  const seen = new Set();
  for (const unit of UNIT_ORDER) {
    const open = openCells(values, unit);
    if (open.length !== 1 || seen.has(open[0]) || cands[open[0]] === 0) continue;
    const [cell] = open;
    const digit = digitsIn(cands[cell])[0];
    seen.add(cell);
    moves.push({
      tactic: 'last-cell',
      title: 'Last cell',
      place: [{ cell, digit }],
      stages: [
        { text: `Look at ${unitName(unit)}. It is nearly full.`, units: [unit] },
        { text: `Only ${cellName(cell)} is still empty. Count from 1 to 9 and see which number is missing.`, units: [unit], cells: { [cell]: 'pattern' } },
        { text: `The missing number is ${digit}, so ${cellName(cell)} is ${digit}.`, units: [unit], cells: { [cell]: 'pattern' }, ghosts: [{ cell, digit }] },
      ],
    });
  }
  return moves;
}

function describeBlockers(values, blockers, crossedOut) {
  if (blockers.length === 0) return 'Earlier work has already crossed it out of every other empty cell here.';
  const digit = values[blockers[0]];
  const covered = blockers.length === 1
    ? `The ${digit} in ${cellName(blockers[0])} already covers`
    : `The ${digit}s in ${names(blockers)} already cover`;
  return crossedOut
    ? `${covered} some of the empty cells here. In the rest, the ${digit} was crossed out earlier.`
    : `${covered} every other empty cell here.`;
}

function findOnlySpots(values, cands) {
  const moves = [];
  const seen = new Set();
  for (const unit of UNIT_ORDER) {
    const open = openCells(values, unit);
    if (open.length < 2) continue;
    for (const digit of DIGITS) {
      const spots = cellsWith(cands, unit, digit);
      if (spots.length !== 1 || seen.has(spots[0])) continue;
      const [cell] = spots;
      seen.add(cell);
      const others = open.filter((c) => c !== cell);
      // The placed copies of this digit that rule out the other empty cells.
      const blockers = [...new Set(others.flatMap((c) => PEERS[c].filter((p) => values[p] === digit).slice(0, 1)))];
      const crossedOut = others.some((c) => !PEERS[c].some((p) => values[p] === digit));
      moves.push({
        tactic: 'only-spot',
        title: 'Only spot',
        place: [{ cell, digit }],
        stages: [
          { text: `Look at ${unitName(unit)} and ask one question: where can the ${digit} go?`, units: [unit] },
          {
            text: describeBlockers(values, blockers, crossedOut),
            units: [unit],
            cells: tone(blockers, 'support'),
          },
          {
            text: `That leaves one spot. ${cellName(cell)} must be ${digit}.`,
            units: [unit],
            cells: { ...tone(blockers, 'support'), [cell]: 'pattern' },
            ghosts: [{ cell, digit }],
          },
        ],
      });
    }
  }
  return moves;
}

function findOnlyNumbers(values, cands) {
  return CELLS.filter((cell) => countDigits(cands[cell]) === 1
    && unitsOf(cell).every((unit) => openCells(values, unit).length > 1)).map((cell) => {
    const [digit] = digitsIn(cands[cell]);
    const blockers = DIGITS.flatMap((d) => PEERS[cell].filter((p) => values[p] === d).slice(0, 1));
    const crossedOut = blockers.length < 8;
    return {
      tactic: 'only-number',
      title: 'Only number',
      place: [{ cell, digit }],
      stages: [
        { text: `Look at one cell this time: ${cellName(cell)}. Which numbers could go there?`, cells: { [cell]: 'pattern' } },
        {
          text: `Its row, column and box already contain ${listWords(blockers.map((b) => String(values[b])).sort())}.${crossedOut ? ' Earlier work crossed out the rest.' : ''}`,
          units: unitsOf(cell),
          cells: { ...tone(blockers, 'support'), [cell]: 'pattern' },
        },
        { text: `Only ${digit} is left, so ${cellName(cell)} is ${digit}.`, cells: { [cell]: 'pattern' }, ghosts: [{ cell, digit }] },
      ],
    };
  });
}

function findLockedCandidates(values, cands) {
  const moves = [];
  for (const unit of UNIT_ORDER) {
    for (const digit of DIGITS) {
      const spots = cellsWith(cands, unit, digit);
      if (spots.length < 2 || spots.length > 3) continue;
      const shared = unitsOf(spots[0]).filter((u) => u !== unit && spots.every((cell) => UNITS[u].includes(cell)));
      for (const other of shared) {
        const eliminate = cellsWith(cands, other, digit).filter((cell) => !spots.includes(cell)).map((cell) => ({ cell, digit }));
        if (eliminate.length === 0) continue;
        const keep = marksFor(spots.map((cell) => ({ cell, digit })), 'keep');
        moves.push({
          tactic: 'locked',
          title: 'Locked line',
          eliminate,
          stages: [
            { text: `Find every spot for ${digit} in ${unitName(unit)}.`, units: [unit] },
            { text: `They are ${names(spots)}, and all of them also sit in ${unitName(other)}.`, units: [unit], cells: tone(spots, 'pattern'), marks: keep },
            {
              text: `One of those cells has to be the ${digit}. Whichever it is, it uses up the ${digit} for ${unitName(other)}, so no other cell there can have it.`,
              units: [other],
              cells: tone(spots, 'pattern'),
              marks: keep,
            },
            { text: describeEliminations(eliminate), units: [other], cells: tone(spots, 'pattern'), marks: [...keep, ...marksFor(eliminate, 'out')] },
          ],
        });
      }
    }
  }
  return moves;
}

// Sets stop at three. Larger ones exist, but nobody spots them by eye, and later tactics cover them.
const SET_NAMES = { 2: 'pair', 3: 'triple' };
const COUNT_NAMES = { 2: 'two', 3: 'three' };

function dedupe(moves) {
  const seen = new Set();
  return moves.filter((move) => {
    const key = move.eliminate.map(({ cell, digit }) => cell * 10 + digit).sort((a, b) => a - b).join();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function findNakedSets(values, cands) {
  const moves = [];
  for (const size of [2, 3]) {
    for (const unit of UNIT_ORDER) {
      const open = openCells(values, unit);
      const small = open.filter((cell) => countDigits(cands[cell]) >= 2 && countDigits(cands[cell]) <= size);
      for (const cells of combinations(small, size)) {
        const mask = cells.reduce((acc, cell) => acc | cands[cell], 0);
        if (countDigits(mask) !== size) continue;
        const digits = digitsIn(mask);
        // The set works on every unit its cells share, which can be a line and a box at once.
        const shared = unitsOf(cells[0]).filter((u) => cells.every((cell) => UNITS[u].includes(cell)));
        const targets = [...new Set(shared.flatMap((u) => UNITS[u]))].filter((cell) => !cells.includes(cell));
        const eliminate = targets.flatMap((cell) => digitsIn(cands[cell] & mask).map((digit) => ({ cell, digit })));
        if (eliminate.length === 0) continue;
        const keep = marksFor(cells.flatMap((cell) => digitsIn(cands[cell]).map((digit) => ({ cell, digit }))), 'keep');
        const numbers = listWords(digits.map(String));
        moves.push({
          tactic: 'naked-set',
          title: `Naked ${SET_NAMES[size]}`,
          eliminate,
          stages: [
            { text: `Look at ${unitName(unit)} for ${COUNT_NAMES[size]} cells that share the same ${COUNT_NAMES[size]} numbers.`, units: [unit] },
            { text: `${names(cells)} hold nothing but ${numbers}.`, units: [unit], cells: tone(cells, 'pattern'), marks: keep },
            {
              text: `${capitalize(COUNT_NAMES[size])} cells, ${COUNT_NAMES[size]} numbers. We don't know which goes where, but between them they use up all of ${numbers}.`,
              units: shared,
              cells: tone(cells, 'pattern'),
              marks: keep,
            },
            { text: `So those numbers can't appear in the cells around them. ${describeEliminations(eliminate)}`, units: shared, cells: tone(cells, 'pattern'), marks: [...keep, ...marksFor(eliminate, 'out')] },
          ],
        });
      }
    }
  }
  return dedupe(moves);
}

function findHiddenSets(values, cands) {
  const moves = [];
  for (const size of [2, 3]) {
    for (const unit of UNIT_ORDER) {
      const candidates = DIGITS.filter((digit) => {
        const count = cellsWith(cands, unit, digit).length;
        return count >= 2 && count <= size;
      });
      for (const digits of combinations(candidates, size)) {
        const mask = digits.reduce((acc, digit) => acc | bit(digit), 0);
        const cells = UNITS[unit].filter((cell) => cands[cell] & mask);
        if (cells.length !== size) continue;
        const eliminate = cells.flatMap((cell) => digitsIn(cands[cell] & ~mask).map((digit) => ({ cell, digit })));
        if (eliminate.length === 0) continue;
        const keep = marksFor(cells.flatMap((cell) => digitsIn(cands[cell] & mask).map((digit) => ({ cell, digit }))), 'keep');
        const numbers = listWords(digits.map(String));
        moves.push({
          tactic: 'hidden-set',
          title: `Hidden ${SET_NAMES[size]}`,
          eliminate,
          stages: [
            { text: `Look at ${unitName(unit)}. This time follow the numbers ${numbers}, not the cells.`, units: [unit] },
            { text: `The only spots for ${numbers} are ${names(cells)}.`, units: [unit], cells: tone(cells, 'pattern'), marks: keep },
            { text: `${capitalize(COUNT_NAMES[size])} numbers need ${COUNT_NAMES[size]} homes, and these are the only ${COUNT_NAMES[size]}. The cells are reserved, so everything else in them is clutter.`, units: [unit], cells: tone(cells, 'pattern'), marks: keep },
            { text: describeEliminations(eliminate), units: [unit], cells: tone(cells, 'pattern'), marks: [...keep, ...marksFor(eliminate, 'out')] },
          ],
        });
      }
    }
  }
  return dedupe(moves);
}

const FISH_NAMES = { 2: 'X-Wing', 3: 'Swordfish', 4: 'Jellyfish' };

function findFish(values, cands) {
  const moves = [];
  for (const size of [2, 3, 4]) {
    for (const digit of DIGITS) {
      for (const byRow of [true, false]) {
        const base = byRow ? 0 : 9;
        const cross = byRow ? 9 : 0;
        const crossOf = byRow ? colOf : rowOf;
        const lines = DIGITS.map((_, i) => base + i).filter((unit) => {
          const count = cellsWith(cands, unit, digit).length;
          return count >= 2 && count <= size;
        });
        for (const chosen of combinations(lines, size)) {
          const corners = chosen.flatMap((unit) => cellsWith(cands, unit, digit));
          const covers = [...new Set(corners.map((cell) => cross + crossOf(cell)))].sort((a, b) => a - b);
          if (covers.length !== size) continue;
          const eliminate = covers
            .flatMap((unit) => cellsWith(cands, unit, digit))
            .filter((cell) => !corners.includes(cell))
            .map((cell) => ({ cell, digit }));
          if (eliminate.length === 0) continue;
          const keep = marksFor(corners.map((cell) => ({ cell, digit })), 'keep');
          const lineNames = listWords(chosen.map(unitName));
          const coverNames = listWords(covers.map(unitName));
          moves.push({
            tactic: 'x-wing',
            title: FISH_NAMES[size],
            eliminate,
            stages: [
              { text: `Follow a single number, ${digit}. Look only at ${lineNames}.`, units: chosen },
              { text: `In those ${byRow ? 'rows' : 'columns'}, ${digit} can only go in ${names(corners)}. They line up in just ${size} ${byRow ? 'columns' : 'rows'}: ${coverNames}.`, units: chosen, cells: tone(corners, 'pattern'), marks: keep },
              {
                text: size === 2
                  ? `If one corner is ${digit}, the opposite corner is too. There are two ways to do it, along one diagonal or the other. Draw both and you get the X.`
                  : `Each of the ${size} ${byRow ? 'rows' : 'columns'} needs its own ${digit}, and no two can share a ${byRow ? 'column' : 'row'}. So they use up all ${size} ${byRow ? 'columns' : 'rows'}.`,
                units: chosen,
                cells: tone(corners, 'pattern'),
                marks: keep,
                links: size === 2
                  ? [[corners[0], corners[3]], [corners[1], corners[2]]].map(([from, to]) => ({ from: { cell: from, digit }, to: { cell: to, digit }, strong: true }))
                  : [],
              },
              { text: `Either way, ${coverNames} get their ${digit} from these cells. ${describeEliminations(eliminate)}`, units: covers, cells: tone(corners, 'pattern'), marks: [...keep, ...marksFor(eliminate, 'out')] },
            ],
          });
        }
      }
    }
  }
  return dedupe(moves);
}

function findXYWings(values, cands) {
  const moves = [];
  const pairs = CELLS.filter((cell) => countDigits(cands[cell]) === 2);
  for (const pivot of pairs) {
    const [x, y] = digitsIn(cands[pivot]);
    const wings = pairs.filter((cell) => sees(cell, pivot));
    for (const a of wings) {
      if (!has(cands[a], x) || has(cands[a], y)) continue;
      const [z] = digitsIn(cands[a] & ~bit(x));
      for (const b of wings) {
        if (cands[b] !== (bit(y) | bit(z))) continue;
        const eliminate = CELLS.filter((cell) => has(cands[cell], z) && sees(cell, a) && sees(cell, b)).map((cell) => ({ cell, digit: z }));
        if (eliminate.length === 0) continue;
        const keep = marksFor([{ cell: a, digit: z }, { cell: b, digit: z }], 'keep');
        const cells = { [pivot]: 'support', [a]: 'pattern', [b]: 'pattern' };
        moves.push({
          tactic: 'xy-wing',
          title: 'XY-Wing',
          eliminate,
          stages: [
            { text: `Start with a cell that has just two numbers. ${cellName(pivot)} is either ${x} or ${y}. Call it the pivot.`, cells: { [pivot]: 'support' } },
            { text: `It sees two more two-number cells, the wings: ${cellName(a)} (${x} or ${z}) and ${cellName(b)} (${y} or ${z}). Each shares one number with the pivot, and both have a ${z}.`, cells, marks: keep },
            {
              text: `If the pivot is ${x}, then ${cellName(a)} must be ${z}.`,
              cells,
              ghosts: [{ cell: pivot, digit: x }, { cell: a, digit: z }],
            },
            {
              text: `If the pivot is ${y}, then ${cellName(b)} must be ${z}. So one wing is always ${z}.`,
              cells,
              ghosts: [{ cell: pivot, digit: y }, { cell: b, digit: z }],
            },
            { text: `Any cell that sees both wings can't be ${z}. ${describeEliminations(eliminate)}`, cells, marks: [...keep, ...marksFor(eliminate, 'out')] },
          ],
        });
      }
    }
  }
  return dedupe(moves);
}

/**
 * Alternating chains. Nodes are single candidates. A strong link means "if this is false, that is
 * true" (the last two spots for a digit, or the last two digits in a cell); a weak link means "if
 * this is true, that is false". A chain that starts false and ends true proves that at least one
 * end is true, so anything that conflicts with both ends goes. One search covers the patterns
 * that older books name separately (skyscraper, two-string kite, W-Wing, XY-chain, coloring).
 */
const MAX_CHAIN_LINKS = 11;

function findChains(values, cands) {
  const id = (cell, digit) => cell * 9 + digit - 1;
  const cellIn = (node) => Math.floor(node / 9);
  const digitIn = (node) => (node % 9) + 1;
  const live = CELLS.flatMap((cell) => digitsIn(cands[cell]).map((digit) => id(cell, digit)));
  const strong = new Map(live.map((node) => [node, new Set()]));
  const weak = new Map(live.map((node) => {
    const cell = cellIn(node);
    const digit = digitIn(node);
    return [node, [
      ...digitsIn(cands[cell] & ~bit(digit)).map((d) => id(cell, d)),
      ...PEERS[cell].filter((peer) => has(cands[peer], digit)).map((peer) => id(peer, digit)),
    ]];
  }));
  const weakSets = new Map([...weak].map(([node, list]) => [node, new Set(list)]));
  const join = (a, b) => {
    strong.get(a).add(b);
    strong.get(b).add(a);
  };
  for (const cell of CELLS) {
    if (countDigits(cands[cell]) === 2) join(...digitsIn(cands[cell]).map((digit) => id(cell, digit)));
  }
  for (let unit = 0; unit < 27; unit += 1) {
    for (const digit of DIGITS) {
      const spots = cellsWith(cands, unit, digit);
      if (spots.length === 2) join(...spots.map((cell) => id(cell, digit)));
    }
  }

  const found = [];
  for (const start of live) {
    if (strong.get(start).size === 0) continue;
    // Breadth-first over (node, on/off), so the first chain to reach a node is the shortest.
    const cameFrom = { on: new Map(), off: new Map([[start, null]]) };
    let frontier = [start];
    for (let length = 1; length <= MAX_CHAIN_LINKS && frontier.length > 0; length += 1) {
      const turningOn = length % 2 === 1;
      const reached = turningOn ? cameFrom.on : cameFrom.off;
      const next = [];
      for (const node of frontier) {
        for (const to of turningOn ? strong.get(node) : weak.get(node)) {
          if (reached.has(to)) continue;
          reached.set(to, node);
          next.push(to);
        }
      }
      if (turningOn && length >= 3) {
        for (const end of next) {
          const outs = end === start
            ? weak.get(start)
            : weak.get(start).filter((node) => weakSets.get(end).has(node));
          if (outs.length === 0 || end < start) continue;
          const path = [end];
          let on = true;
          while (path.length <= length) {
            path.push((on ? cameFrom.on : cameFrom.off).get(path[path.length - 1]));
            on = !on;
          }
          found.push({ path: path.reverse(), outs });
        }
      }
      frontier = next;
    }
  }
  found.sort((a, b) => a.path.length - b.path.length || b.outs.length - a.outs.length);

  const covered = new Set();
  const moves = [];
  for (const { path, outs } of found) {
    if (outs.every((node) => covered.has(node))) continue;
    outs.forEach((node) => covered.add(node));
    moves.push(toChainMove(cands, path.map((node) => ({ cell: cellIn(node), digit: digitIn(node) })), outs.map((node) => ({ cell: cellIn(node), digit: digitIn(node) }))));
  }
  return moves;
}

// Two cells can share a line and a box; the link only exists in the one with no third spot.
const linkingUnit = (cands, a, b) => unitsOf(a.cell).find((unit) =>
  UNITS[unit].includes(b.cell) && cellsWith(cands, unit, a.digit).length === 2);

function toChainMove(cands, path, eliminate) {
  const first = path[0];
  const last = path[path.length - 1];
  const label = ({ cell, digit }) => `${cellName(cell)} is ${digit}`;
  const loop = first.cell === last.cell && first.digit === last.digit;
  const links = path.slice(1).map((to, i) => ({ from: path[i], to, strong: i % 2 === 0 }));
  const marks = path.map((node, i) => ({ ...node, tone: i % 2 === 0 ? 'off' : 'keep' }));
  const startCell = { [first.cell]: 'pattern' };
  const stages = [
    { text: `A chain is a row of dominoes. Start with the ${first.digit} in ${cellName(first.cell)} and ask: what if it is not there?`, cells: startCell, marks: marks.slice(0, 1) },
  ];
  // Walk two links at a time: "so this is true, which means that is false".
  for (let i = 1; i < path.length; i += 2) {
    const on = path[i];
    const before = path[i - 1];
    const reason = on.cell === before.cell
      ? 'the only other number in that cell'
      : `the only other spot in ${unitName(linkingUnit(cands, on, before))}`;
    const off = path[i + 1];
    stages.push({
      text: `${i === 1 ? 'Then' : 'So'} ${label(on)}, ${reason}.${off ? ` That rules out ${off.digit} in ${cellName(off.cell)}.` : ''}`,
      cells: tone(path.slice(0, i + 2).map((node) => node.cell), 'pattern'),
      marks: loop && i === path.length - 1 ? marks.slice(1, i + 1) : marks.slice(0, i + 2),
      links: links.slice(0, i + 1),
    });
  }
  const chainCells = tone(path.map((node) => node.cell), 'pattern');
  stages.push({
    text: loop
      ? `The chain came back and contradicted itself: if ${cellName(first.cell)} is not ${first.digit}, then it is. So it has to be ${first.digit}. ${describeEliminations(eliminate)}`
      : `So if ${cellName(first.cell)} is not ${first.digit}, then ${label(last)}. At least one end of the chain is true, and anything that clashes with both ends is false. ${describeEliminations(eliminate)}`,
    cells: chainCells,
    marks: [{ ...first, tone: 'keep' }, { ...last, tone: 'keep' }, ...marksFor(eliminate, 'out')],
    links,
  });
  return { tactic: 'chain', title: 'Chain', eliminate, stages, length: path.length - 1 };
}

// Simplest first. The order is the curriculum, and it is also how puzzles are graded.
export const TACTIC_FINDERS = [
  ['last-cell', findLastCells],
  ['only-spot', findOnlySpots],
  ['only-number', findOnlyNumbers],
  ['locked', findLockedCandidates],
  ['naked-set', findNakedSets],
  ['hidden-set', findHiddenSets],
  ['x-wing', findFish],
  ['xy-wing', findXYWings],
  ['chain', findChains],
  ['what-if', findWhatIfs],
];
export const TACTIC_ORDER = TACTIC_FINDERS.map(([id]) => id);

export const findMoves = (tactic, values, cands) => TACTIC_FINDERS[TACTIC_ORDER.indexOf(tactic)][1](values, cands);

/**
 * Every move on the board, grouped by tactic id. Chains drop anything a simpler tactic already
 * removes, and what-if only runs when nothing else works: it could "solve" any position, which
 * would teach nobody anything.
 */
export function analyze(values, cands) {
  const byTactic = {};
  const simplerOuts = new Set();
  let total = 0;
  for (const [tactic, find] of TACTIC_FINDERS) {
    let moves = [];
    if (tactic !== 'what-if' || total === 0) moves = find(values, cands);
    if (tactic === 'chain') {
      moves = moves.filter((move) => move.eliminate.some(({ cell, digit }) => !simplerOuts.has(cell * 10 + digit)));
    }
    for (const move of moves) for (const { cell, digit } of move.eliminate ?? []) simplerOuts.add(cell * 10 + digit);
    byTactic[tactic] = moves;
    total += moves.length;
  }
  return byTactic;
}

/** The simplest move available, or null when the board is full (or broken). */
export function nextMove(values, cands) {
  for (const [, find] of TACTIC_FINDERS) {
    const [move] = find(values, cands);
    if (move) return move;
  }
  return null;
}

/** Apply a move to a board, returning new values and struck masks. */
export function applyMove(values, struck, move) {
  const nextValues = values.slice();
  const nextStruck = struck.slice();
  for (const { cell, digit } of move.place ?? []) nextValues[cell] = digit;
  for (const { cell, digit } of move.eliminate ?? []) nextStruck[cell] |= bit(digit);
  return { values: nextValues, struck: nextStruck };
}

/**
 * Solve the way the coach would, always taking the simplest move. Returns the tactics used and
 * whether the board was finished. `onStep` sees each position before its move is made.
 */
export function solveWithTactics(start, onStep) {
  let values = start.slice();
  let struck = CELLS.map(() => 0);
  const used = new Set();
  for (;;) {
    const cands = computeCandidates(values, struck);
    const move = nextMove(values, cands);
    if (!move) break;
    onStep?.({ values, struck, cands, move });
    used.add(move.tactic);
    ({ values, struck } = applyMove(values, struck, move));
  }
  return { values, solved: values.every(Boolean), used: TACTIC_ORDER.filter((tactic) => used.has(tactic)) };
}
