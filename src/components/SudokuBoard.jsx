import { memo, useEffect, useRef } from 'react';
import clsx from 'clsx';
import { DIGITS, UNITS, cellName, colOf, digitsIn, rowOf, sees } from '../sudoku/grid.js';

// Walkthrough tints, strongest first. Solid colors, because the grid lines are the board's own
// background showing through the gaps and would muddy a translucent cell.
const SAME_NUMBER = 'bg-[#afe9ff]';
const TONES = {
  pattern: 'bg-[#a5fdd3]',
  support: SAME_NUMBER,
  target: 'bg-[#f6c9a4]',
};

const MARK_TONES = {
  keep: 'bg-foreground font-bold text-white',
  off: 'bg-white font-bold text-foreground ring-1 ring-inset ring-foreground',
  out: 'bg-accent-orange font-bold text-foreground line-through decoration-2',
};

function cellBackground({ stage, cell, selected, values, given, inUnit }) {
  if (stage) {
    if (stage.cells?.[cell]) return TONES[stage.cells[cell]];
    if (inUnit) return 'bg-brand-100';
    return given ? 'bg-gray-100' : 'bg-white';
  }
  if (cell === selected) return 'bg-accent-yellow';
  if (values[selected] && values[cell] === values[selected]) return SAME_NUMBER;
  if (selected !== null && sees(cell, selected)) return given ? 'bg-brand-100' : 'bg-brand-50';
  return given ? 'bg-gray-100' : 'bg-white';
}

function numberColor({ graded, isRight, isRevealed }) {
  if (graded) return isRight ? 'text-green-700' : 'text-red-600';
  return isRevealed ? 'text-accent-teal' : 'text-brand-600';
}

// Centers of the small numbers inside a cell, in board units (one cell = 10).
const markPoint = ({ cell, digit }) => ({
  x: colOf(cell) * 10 + 2.1 + ((digit - 1) % 3) * 2.9,
  y: rowOf(cell) * 10 + 2.1 + Math.floor((digit - 1) / 3) * 2.9,
});

function ChainLinks({ links }) {
  const isChain = links.some(({ strong }) => !strong);
  return (
    <svg viewBox="0 0 90 90" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {links.map(({ from, to, strong }, i) => {
        const start = markPoint(from);
        const end = markPoint(to);
        // Stop short of both marks so the numbers stay readable.
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        const inset = Math.min(1.7, length / 3) / length;
        const a = { x: start.x + (end.x - start.x) * inset, y: start.y + (end.y - start.y) * inset };
        const b = { x: end.x - (end.x - start.x) * inset, y: end.y - (end.y - start.y) * inset };
        // A slight bow keeps a chain from hiding the marks it passes over.
        const bend = isChain && from.cell !== to.cell ? 0.12 : 0;
        const mid = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
        return (
          <path
            key={i}
            d={`M${a.x} ${a.y}Q${mid.x} ${mid.y} ${b.x} ${b.y}`}
            fill="none"
            stroke="#e07020"
            strokeWidth="0.55"
            strokeLinecap="round"
            strokeDasharray={strong ? undefined : '1.4 1.2'}
          />
        );
      })}
    </svg>
  );
}

/**
 * The 9x9 board. `marks` are the pencil-mark masks to show. Passing the `solution` colors the
 * player's numbers green or red. Passing a walkthrough `stage` swaps the
 * usual selection highlights for the coach's.
 */
function SudokuBoard({ values, givens, marks, selected = null, onSelect, conflicts, solution = null, wrong = [], revealed = [], stage = null, hidden = false }) {
  const litCells = new Set((stage?.units ?? []).flatMap((unit) => UNITS[unit]));
  const ghosts = new Map((stage?.ghosts ?? []).map(({ cell, digit }) => [cell, digit]));
  const markTones = new Map((stage?.marks ?? []).map(({ cell, digit, tone }) => [cell * 10 + digit, tone]));

  // Keep keyboard focus on the selected cell, but only when focus is already on the board.
  const board = useRef(null);
  useEffect(() => {
    if (selected === null || !board.current.contains(document.activeElement)) return;
    board.current.querySelectorAll('[role="gridcell"]')[selected].focus({ preventScroll: true });
  }, [selected]);

  return (
    <div
      ref={board}
      className="relative aspect-square w-full select-none border-3 border-foreground bg-foreground"
      style={{ containerType: 'inline-size' }}
    >
      <div role="grid" aria-label="Sudoku board" className="grid h-full w-full grid-rows-9 gap-px bg-gray-400">
        {DIGITS.map((_, row) => (
          <div key={row} role="row" className={clsx('grid grid-cols-9 gap-px', (row === 2 || row === 5) && 'border-b-2 border-foreground')}>
            {UNITS[row].map((cell) => {
              const col = colOf(cell);
              const value = values[cell];
              const given = givens[cell] !== 0;
              const ghost = value ? undefined : ghosts.get(cell);
              const graded = solution !== null && value !== 0 && !given;
              const isRight = graded && value === solution[cell];
              const isWrong = wrong.includes(cell) || (graded && !isRight);
              const cellMarks = !value && !ghost ? digitsIn(marks[cell]) : [];
              const label = [
                cellName(cell),
                hidden ? 'hidden' : value || (ghost && `proposed ${ghost}`) || (cellMarks.length > 0 ? `pencil marks ${cellMarks.join(' ')}` : 'empty'),
                given && 'given',
                isRight && 'correct',
                isWrong && 'incorrect',
                !isWrong && conflicts?.has(cell) && 'repeated',
              ].filter(Boolean).join(', ');
              return (
                <button
                  key={cell}
                  type="button"
                  role="gridcell"
                  aria-label={label}
                  aria-selected={cell === selected}
                  tabIndex={cell === (selected ?? 0) ? 0 : -1}
                  onClick={() => onSelect?.(cell)}
                  className={clsx(
                    'relative flex min-w-0 items-center justify-center leading-none focus-visible:z-10',
                    (col === 2 || col === 5) && 'border-r-2 border-foreground',
                    hidden ? 'bg-white' : cellBackground({ stage, cell, selected, values, given, inUnit: litCells.has(cell) }),
                  )}
                >
                  {!hidden && (value || ghost) && (
                    <span
                      className={clsx(
                        'font-display',
                        given ? 'font-bold text-foreground' : 'font-medium',
                        !given && !ghost && numberColor({ graded, isRight, isRevealed: revealed.includes(cell) }),
                        ghost && 'text-accent-orange',
                      )}
                      style={{ fontSize: '6.6cqw' }}
                    >
                      {value || ghost}
                    </span>
                  )}
                  {!hidden && cellMarks.length > 0 && (
                    <span className="absolute inset-[6%] grid grid-cols-3 grid-rows-3 font-sans text-gray-600" style={{ fontSize: '2.6cqw' }}>
                      {DIGITS.map((digit) => (
                        <span
                          key={digit}
                          className={clsx('flex items-center justify-center', cellMarks.includes(digit) && MARK_TONES[markTones.get(cell * 10 + digit)])}
                        >
                          {cellMarks.includes(digit) ? digit : ''}
                        </span>
                      ))}
                    </span>
                  )}
                  {!hidden && isWrong && (
                    <svg viewBox="0 0 10 10" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                      <path d="M1 9L9 1" stroke="#dc2626" strokeWidth="0.6" />
                    </svg>
                  )}
                  {!hidden && !isWrong && conflicts?.has(cell) && (
                    <span className="absolute bottom-[10%] right-[10%] h-[14%] w-[14%] rounded-full bg-red-600" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {stage?.links?.length > 0 && <ChainLinks links={stage.links} />}
    </div>
  );
}

export default memo(SudokuBoard);
