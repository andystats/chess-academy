import clsx from 'clsx';
import { DIGITS } from '../sudoku/grid.js';

const KEY = 'flex items-center justify-center bg-gray-100 transition-colors hover:bg-accent-yellow';

// The number pad. `counts` (how many of each digit are placed) dims a finished digit. Lessons leave
// out erase and undo by not passing their handlers.
export default function SudokuPad({ marking, onDigit, onErase, onUndo, canUndo, counts }) {
  return (
    <div>
      <div className="grid grid-cols-9 gap-1 lg:grid-cols-3 lg:gap-1.5">
        {DIGITS.map((digit) => (
          <button
            key={digit}
            type="button"
            aria-label={marking ? `Pencil mark ${digit}` : `Number ${digit}`}
            onClick={() => onDigit(digit)}
            className={clsx(
              KEY,
              'min-h-touch font-display font-bold lg:min-h-[4.25rem]',
              marking ? 'text-base' : 'text-2xl',
              counts?.[digit] >= 9 ? 'text-gray-400' : 'text-foreground',
            )}
          >
            {digit}
          </button>
        ))}
      </div>
      {onErase && (
        <div className="mt-1 grid grid-cols-2 gap-1 lg:mt-1.5 lg:gap-1.5">
          <button type="button" onClick={onErase} className={clsx(KEY, 'min-h-touch text-sm font-semibold')}>Erase</button>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className={clsx(KEY, 'min-h-touch text-sm font-semibold disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-gray-100')}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
