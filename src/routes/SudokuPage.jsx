import { Link } from 'react-router-dom';
import SudokuSidecar from '../components/SudokuSidecar.jsx';
import { formatDay } from '../sudoku/daily.js';
import { LEVELS, TACTICS } from '../sudoku/guide.js';
import { puzzlesOn, today } from '../sudoku/library.js';
import { loadLessonsDone, puzzleStatus } from '../sudoku/saves.js';

const STATUS_LABELS = { new: 'Play →', started: 'Continue →', solved: 'Solved ✓' };

// The whole Sudoku room: today's puzzle at each level, with the tactics that level takes.
// The standalone app (apps/sudoku) passes its own title and adds a few lines at the end.
export default function SudokuPage({ title = 'Sudoku', children }) {
  const lessonsDone = loadLessonsDone();
  const number = today();
  const puzzles = puzzlesOn(number);
  const isOpen = ({ id }) => !lessonsDone.includes(id);
  // Carry on after the furthest lesson done, so skipping the basics stays skipped.
  const furthest = Math.max(-1, ...lessonsDone.map((done) => TACTICS.findIndex(({ id }) => id === done)));
  const nextLesson = TACTICS.slice(furthest + 1).find(isOpen) ?? TACTICS.find(isOpen) ?? TACTICS[0];

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <header className="pb-8">
        <div className="flex items-end justify-between gap-6">
          <h1 className="font-display text-4xl font-extrabold uppercase leading-none tracking-tight text-foreground sm:text-6xl">{title}</h1>
          <SudokuSidecar className="h-16 w-[6.6rem] sm:h-24 sm:w-[9.9rem]" />
        </div>
        <p className="mt-4 text-base leading-7 text-gray-700">
          Ten tactics finish any puzzle.{' '}
          <Link to={`/sudoku/learn/${nextLesson.id}`} className="font-bold text-foreground underline underline-offset-4 hover:bg-accent-yellow">
            {lessonsDone.length === 0 ? 'Start the tour' : `Continue the tour: ${nextLesson.name}`}
          </Link>
          {nextLesson.level === 'easy' && (
            <>
              {' '}or{' '}
              <Link to="/sudoku/learn/locked" className="font-bold text-foreground underline underline-offset-4 hover:bg-accent-yellow">skip the basics</Link>
            </>
          )}
          .
        </p>
      </header>

      <div className="flex items-baseline justify-between gap-4 border-b-3 border-foreground pb-2">
        <h2 className="text-base font-bold">{formatDay(number, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
        <Link to="/sudoku/archive" className="font-bold underline underline-offset-4 hover:bg-accent-yellow">Archive</Link>
      </div>
      <ul>
        {LEVELS.map(({ id, label }, i) => {
          const puzzle = puzzles[i];
          return (
            <li key={id} className="border-b border-foreground pb-3 pt-4">
              <Link to={`/sudoku/play/${puzzle.id}`} className="flex items-baseline justify-between gap-4 hover:bg-accent-yellow">
                <span className="font-display text-3xl font-extrabold uppercase tracking-tight sm:text-4xl">{label}</span>
                <span className="text-right text-sm font-semibold">
                  {STATUS_LABELS[puzzleStatus(puzzle)]}
                </span>
              </Link>
                <p className="flex flex-wrap gap-x-5 text-sm text-gray-600">
                  {TACTICS.filter(({ level }) => level === id).map((tactic) => (
                    <Link key={tactic.id} to={`/sudoku/learn/${tactic.id}`} className="inline-flex min-h-[2.75rem] items-center underline decoration-gray-300 underline-offset-4 hover:text-foreground hover:decoration-foreground">
                      {tactic.name}{lessonsDone.includes(tactic.id) && <span className="ml-1 text-correct" role="img" aria-label="done">✓</span>}
                    </Link>
                  ))}
                </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-sm leading-6 text-gray-600">
        Four new puzzles every day at midnight. All of them are{' '}
        <a
          href="https://github.com/andystats/chess-academy/blob/main/scripts/build-sudoku-library.mjs"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          made and graded by this app
        </a>
        .
      </p>
      {children}
    </div>
  );
}
