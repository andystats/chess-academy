import { useId } from 'react';
import clsx from 'clsx';

/**
 * The coach's side of the board. One button drives everything and never moves or unmounts: "Show me
 * a move", then "Next" for each step, then the action. Lessons and live puzzles both use it, so
 * the hand and the keyboard focus can stay put from start to finish.
 */
export default function SudokuCoach({ title, step, action, onBack, text, actionRef, children }) {
  const textId = useId();
  return (
    <section aria-label="Coach">
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={onBack ?? undefined}
          disabled={!onBack}
          aria-label="Previous step"
          className="min-h-[3.5rem] w-14 shrink-0 bg-gray-100 text-xl font-bold hover:bg-accent-yellow disabled:text-gray-300 disabled:hover:bg-gray-100"
        >
          ←
        </button>
        <button
          type="button"
          ref={actionRef}
          onClick={action.run}
          aria-describedby={textId}
          className="min-h-[3.5rem] flex-1 bg-foreground px-4 text-base font-bold text-white transition-colors hover:bg-accent-yellow hover:text-foreground"
        >
          {action.label}
        </button>
      </div>
      <div className="mt-5 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-bold uppercase tracking-tight">{title}</h2>
        <span className="font-mono text-xs text-gray-500">{step}</span>
      </div>
      <p id={textId} aria-live="polite" className="mt-2 text-base leading-7 text-gray-800">{text}</p>
      {children}
    </section>
  );
}

/** The tactics for a puzzle. The rows never change; the ones that work right now are lit. */
export function SudokuTacticList({ tactics, moves, onStart }) {
  return (
    <ul className="mt-4 border-t border-gray-300">
      {tactics.map(({ id, name }) => {
        const available = moves?.[id].length > 0;
        return (
          <li key={id} className="border-b border-gray-200">
            <button
              type="button"
              disabled={!available}
              onClick={() => onStart(id)}
              className={clsx(
                'flex min-h-[2.75rem] w-full items-center justify-between text-left text-sm font-semibold',
                available ? 'text-foreground hover:bg-accent-yellow' : 'cursor-not-allowed text-gray-400',
              )}
            >
              {name}
              {available && <span className="bg-[#a5fdd3] px-1.5 py-0.5 font-mono text-[11px]">works now</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
