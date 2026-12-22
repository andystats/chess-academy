// The last-resort tactic: suppose a candidate is true and follow it until the board breaks. A
// puzzle with one solution refutes every wrong candidate, so this is what guarantees that the
// coach can always make progress, however hard the puzzle is.

import { ALL, CELLS, PEERS, UNITS, bit, cellName, countDigits, digitsIn, has, listWords, unitName } from './grid.js';

const NO_CAUSE = -1;

/**
 * Place `digit` in `cell` and follow only singles from there. Returns the contradiction with the
 * steps that lead to it (irrelevant steps pruned), or the stalled position when nothing breaks.
 */
function followSingles(values, cands, cell, digit) {
  const grid = values.slice();
  const marks = cands.slice();
  const steps = [];
  // causes[cell * 10 + digit]: which step removed that candidate, so the proof can be traced back.
  const causes = new Map();
  const queue = [{ cell, digit, why: 'assume', unit: null }];
  const queued = new Set([cell]);
  let broken = null;

  const remove = (target, d, step) => {
    if (!has(marks[target], d)) return;
    marks[target] &= ~bit(d);
    causes.set(target * 10 + d, step);
  };

  const scan = () => {
    for (const c of CELLS) {
      if (!grid[c] && marks[c] === 0) return { cell: c };
    }
    for (let unit = 0; unit < 27; unit += 1) {
      let placed = 0;
      let once = 0;
      let twice = 0;
      for (const c of UNITS[unit]) {
        if (grid[c]) placed |= bit(grid[c]);
        twice |= once & marks[c];
        once |= marks[c];
      }
      const homeless = digitsIn(ALL & ~(placed | once));
      if (homeless.length > 0) return { unit, digit: homeless[0] };
      for (const d of digitsIn(once & ~twice)) {
        const spot = UNITS[unit].find((c) => has(marks[c], d));
        if (!queued.has(spot)) {
          queued.add(spot);
          queue.push({ cell: spot, digit: d, why: 'only-spot', unit });
        }
      }
    }
    for (const c of CELLS) {
      if (!grid[c] && countDigits(marks[c]) === 1 && !queued.has(c)) {
        queued.add(c);
        queue.push({ cell: c, digit: digitsIn(marks[c])[0], why: 'only-number', unit: null });
      }
    }
    return null;
  };

  while (queue.length && !broken) {
    const step = queue.shift();
    // A queued digit can be knocked out by an earlier step in the queue; that is itself a break.
    if (!has(marks[step.cell], step.digit)) {
      broken = step.why === 'only-spot' ? { unit: step.unit, digit: step.digit } : { cell: step.cell };
      break;
    }
    const index = steps.length;
    steps.push(step);
    grid[step.cell] = step.digit;
    for (const d of digitsIn(marks[step.cell])) if (d !== step.digit) remove(step.cell, d, index);
    marks[step.cell] = 0;
    for (const peer of PEERS[step.cell]) remove(peer, step.digit, index);
    broken = scan();
  }

  if (!broken) return { broken: null, values: grid, cands: marks };

  // Walk the causes backwards from the contradiction to keep only the steps that matter.
  const needed = new Set([0]);
  const visitCell = (c) => {
    for (const d of digitsIn(cands[c])) visit(causes.get(c * 10 + d) ?? NO_CAUSE);
  };
  const visitUnit = (unit, d, except) => {
    for (const c of UNITS[unit]) if (c !== except && has(cands[c], d)) visit(causes.get(c * 10 + d) ?? NO_CAUSE);
  };
  function visit(index) {
    if (index === NO_CAUSE || needed.has(index)) return;
    needed.add(index);
    const step = steps[index];
    if (step.why === 'only-number') {
      for (const d of digitsIn(cands[step.cell])) {
        const cause = causes.get(step.cell * 10 + d) ?? NO_CAUSE;
        if (d !== step.digit && cause < index) visit(cause);
      }
    } else if (step.why === 'only-spot') {
      visitUnit(step.unit, step.digit, step.cell);
    }
  }
  if (broken.unit !== undefined) visitUnit(broken.unit, broken.digit, null);
  else visitCell(broken.cell);
  return { broken, steps: steps.filter((_, index) => needed.has(index)) };
}

/** True when `digit` in `cell` cannot be completed, trying every branch if singles stall. */
function failsEverywhere(values, cands, cell, digit) {
  const result = followSingles(values, cands, cell, digit);
  if (result.broken) return true;
  const open = CELLS.filter((c) => !result.values[c]);
  if (open.length === 0) return false;
  const next = open.reduce((a, b) => (countDigits(result.cands[b]) < countDigits(result.cands[a]) ? b : a));
  return digitsIn(result.cands[next]).every((d) => failsEverywhere(result.values, result.cands, next, d));
}

const STEPS_PER_STAGE = 3;

function describeStep(step) {
  const reason = step.why === 'only-number'
    ? 'nothing else is left there'
    : `it is the only spot for ${step.digit} in ${unitName(step.unit)}`;
  return `${cellName(step.cell)} must be ${step.digit} (${reason})`;
}

function toMove(cell, digit, proof) {
  const name = cellName(cell);
  const eliminate = [{ cell, digit }];
  const ghosts = [{ cell, digit }];
  const stages = [
    {
      text: `Nothing simpler is available, so test an idea. Look at ${name} and pick out the ${digit}.`,
      cells: { [cell]: 'pattern' },
    },
    { text: `Suppose ${name} really is ${digit}. Follow only what that forces.`, cells: { [cell]: 'pattern' }, ghosts: [...ghosts] },
  ];
  if (!proof) {
    stages.push({
      text: `This one runs deeper than a single line of forced moves. I tried every way to finish the board with ${digit} in ${name}, and every one of them breaks.`,
      cells: { [cell]: 'pattern' },
      ghosts: [...ghosts],
    });
  } else {
    const forced = proof.steps.slice(1);
    for (let i = 0; i < forced.length; i += STEPS_PER_STAGE) {
      const group = forced.slice(i, i + STEPS_PER_STAGE);
      ghosts.push(...group.map((step) => ({ cell: step.cell, digit: step.digit })));
      stages.push({
        text: `Then ${listWords(group.map(describeStep))}.`,
        cells: Object.fromEntries([[cell, 'pattern'], ...group.map((step) => [step.cell, 'support'])]),
        ghosts: [...ghosts],
      });
    }
    const { broken } = proof;
    stages.push({
      text: broken.unit !== undefined
        ? `Now ${unitName(broken.unit)} has nowhere left to put a ${broken.digit}. That is impossible.`
        : `Now ${cellName(broken.cell)} has no number left at all. That is impossible.`,
      units: broken.unit !== undefined ? [broken.unit] : [],
      cells: broken.unit !== undefined ? { [cell]: 'pattern' } : { [cell]: 'pattern', [broken.cell]: 'target' },
      ghosts: [...ghosts],
    });
  }
  stages.push({
    text: `The idea broke the board, so the idea was wrong. ${name} is not ${digit}. Cross it out.`,
    cells: { [cell]: 'pattern' },
    marks: [{ cell, digit, tone: 'out' }],
  });
  return { tactic: 'what-if', title: 'What if', eliminate, stages, length: proof ? proof.steps.length : 99 };
}

/**
 * Candidates that a what-if disproves, shortest proof first. Falls back to an exhaustive search,
 * for one candidate only, when no single line of forced moves breaks the board.
 */
export function findWhatIfs(values, cands) {
  const moves = [];
  for (const cell of CELLS) {
    for (const digit of digitsIn(cands[cell])) {
      const result = followSingles(values, cands, cell, digit);
      if (result.broken) moves.push({ cell, digit, proof: result });
    }
  }
  if (moves.length > 0) {
    moves.sort((a, b) => a.proof.steps.length - b.proof.steps.length);
    return moves.map((move) => toMove(move.cell, move.digit, move.proof));
  }
  for (const cell of CELLS) {
    for (const digit of digitsIn(cands[cell])) {
      if (countDigits(cands[cell]) > 1 && failsEverywhere(values, cands, cell, digit)) return [toMove(cell, digit, null)];
    }
  }
  return [];
}

