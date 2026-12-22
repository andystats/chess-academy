import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import BackLink from '../components/ui/BackLink.jsx';
import { formatDay } from '../sudoku/daily.js';
import { LEVELS } from '../sudoku/guide.js';
import { daysOut, puzzlesOn } from '../sudoku/library.js';
import { puzzleStatus } from '../sudoku/saves.js';

const monthOf = (number) => formatDay(number, { month: 'long', year: 'numeric' });

// Past days, one month at a time: a plain line of text per day, newest first.
export default function SudokuArchivePage() {
  const days = Array.from({ length: daysOut() }, (_, i) => daysOut() - i);
  const months = [...new Set(days.map(monthOf))];
  const [index, setIndex] = useState(0);
  const month = months[index];

  return (
    <div className="pb-14">
      <BackLink to="/sudoku" label="Sudoku" />
      <div className="mx-auto max-w-3xl px-5 pt-4">
        <div className="flex items-end justify-between gap-4 border-b-3 border-foreground pb-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-5xl">Archive</h1>
            <p aria-live="polite" className="mt-3 text-base font-bold">{month}</p>
          </div>
          <div className="flex gap-1.5">
            {[['Earlier month', '←', index + 1], ['Later month', '→', index - 1]].map(([label, arrow, target]) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                disabled={!months[target]}
                onClick={() => setIndex(target)}
                className="h-12 w-12 bg-gray-100 text-xl font-bold hover:bg-accent-yellow disabled:text-gray-300 disabled:hover:bg-gray-100"
              >
                {arrow}
              </button>
            ))}
          </div>
        </div>
        <ul>
          {days.filter((number) => monthOf(number) === month).map((number) => (
            <li key={number} className="flex items-center justify-between gap-3 border-b border-gray-200">
              <span className="font-mono text-sm">{formatDay(number, { day: 'numeric' }).padStart(2, '0')} <span className="text-gray-500">{formatDay(number, { weekday: 'short' })}</span></span>
              <span className="flex gap-3 sm:gap-6">
                {puzzlesOn(number).map((puzzle, i) => {
                  const status = puzzleStatus(puzzle);
                  return (
                    <Link
                      key={puzzle.id}
                      to={`/sudoku/play/${puzzle.id}`}
                      aria-label={`${LEVELS[i].label}, ${formatDay(number, { month: 'long', day: 'numeric' })}${status === 'new' ? '' : `, ${status}`}`}
                      className={clsx(
                        'inline-flex min-h-[2.75rem] items-center text-sm font-semibold hover:bg-accent-yellow hover:text-foreground',
                        status === 'solved' && 'text-gray-400 line-through',
                        status === 'started' && 'underline decoration-2 underline-offset-4',
                      )}
                    >
                      {LEVELS[i].label}
                    </Link>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-gray-600">Crossed out: solved. Underlined: started.</p>
      </div>
    </div>
  );
}
