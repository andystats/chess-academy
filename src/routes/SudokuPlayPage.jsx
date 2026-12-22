import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import SudokuBoard from '../components/SudokuBoard.jsx';
import SudokuCelebration from '../components/SudokuCelebration.jsx';
import SudokuCoach, { SudokuTacticList } from '../components/SudokuCoach.jsx';
import SudokuLayout from '../components/SudokuLayout.jsx';
import SudokuPad from '../components/SudokuPad.jsx';
import { shortDate } from '../sudoku/daily.js';
import { CELLS, computeCandidates, findConflicts } from '../sudoku/grid.js';
import { createGame, findMistakes, gameReducer, isSolved, shownMarks, toSave } from '../sudoku/game.js';
import { LEVELS, TACTICS, getTactic, levelIndex } from '../sudoku/guide.js';
import { getPuzzle, puzzleAfter } from '../sudoku/library.js';
import { loadGame, loadGrading, saveGame, saveGrading } from '../sudoku/saves.js';
import { analyze } from '../sudoku/tactics.js';
import { useBoardKeys } from '../sudoku/useBoardKeys.js';
import NotFoundPage from './NotFoundPage.jsx';

const VIEWS = [
  { id: 'normal', label: 'Normal' },
  { id: 'candidate', label: 'Candidate' },
  { id: 'coach', label: 'Coach' },
];

const formatTime = (seconds) => {
  const pad = (n) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`;
};

export default function SudokuPlayPage() {
  const puzzle = getPuzzle(useParams().puzzleId);
  if (!puzzle) return <NotFoundPage />;
  return <SudokuGame key={puzzle.id} puzzle={puzzle} />;
}

function SudokuGame({ puzzle }) {
  const navigate = useNavigate();
  const [save] = useState(() => loadGame(puzzle));
  const [game, dispatch] = useReducer(gameReducer, null, () => createGame(puzzle, save));
  const [seconds, setSeconds] = useState(save?.seconds ?? 0);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState('normal'); // what a digit does; the coach view leaves it alone
  const [coaching, setCoaching] = useState(false);
  const [selected, setSelected] = useState(() => CELLS.find((cell) => !game.values[cell]) ?? 0);
  const [walk, setWalk] = useState(null); // { move, stage, values, struck }
  const [note, setNote] = useState(null);
  const [grading, setGrading] = useState(loadGrading);
  const [won, setWon] = useState(false); // solved just now, by playing: cue the duck
  const actionRef = useRef(null);

  const { values, struck } = game;
  const solved = isSolved(game);
  const ticking = !paused && !solved;

  useEffect(() => {
    if (!ticking) return undefined;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  useEffect(() => {
    const pauseWhenAway = () => document.hidden && setPaused(true);
    document.addEventListener('visibilitychange', pauseWhenAway);
    return () => document.removeEventListener('visibilitychange', pauseWhenAway);
  }, []);

  // An untouched puzzle is not "started", so opening one to look at it saves nothing.
  const touched = useRef(Boolean(save));
  useEffect(() => {
    if (game.past.length > 0) touched.current = true;
    if (touched.current) saveGame(puzzle, { ...toSave(game), seconds, solved });
  }, [puzzle, game, seconds, solved]);

  // Finishing the puzzle swaps the panel; if that removed the focused control, hand focus on.
  useEffect(() => {
    if (solved && document.activeElement === document.body) actionRef.current?.focus({ preventScroll: true });
  }, [solved]);

  const hasMistakes = findMistakes(game).length > 0;
  const candidates = useMemo(() => computeCandidates(values, struck), [values, struck]);
  const moves = useMemo(() => (hasMistakes || solved ? null : analyze(values, candidates)), [hasMistakes, solved, values, candidates]);
  const conflicts = useMemo(() => findConflicts(values), [values]);
  const marks = useMemo(() => shownMarks(game), [game]);
  const counts = useMemo(() => values.reduce((acc, value) => ({ ...acc, [value]: (acc[value] ?? 0) + 1 }), {}), [values]);

  // A walkthrough holds only for the exact board it was opened on, so any real change ends it and
  // a rejected key press does not.
  const active = coaching && walk?.values === values && walk?.struck === struck ? walk : null;
  const stage = active?.move.stages[active.stage] ?? null;

  const act = (action) => {
    setNote(null);
    // Revealing the whole answer is not a win, and undo or reset sends the duck home.
    setWon(!solved && action.type !== 'reveal' && isSolved(gameReducer(game, action)));
    dispatch(action);
  };
  const enterDigit = (digit, shift = false) => {
    const marking = (mode === 'candidate') !== shift; // Shift borrows the other mode for one key
    act({ type: marking ? 'mark' : 'enter', cell: selected, digit, graded: grading });
  };
  const toggleGrading = () => {
    saveGrading(!grading);
    setGrading(!grading);
  };
  const undo = () => act({ type: 'undo' });
  const erase = () => act({ type: 'erase', cell: selected });
  const setView = (view) => {
    setCoaching(view === 'coach');
    if (view !== 'coach') setMode(view);
  };
  const toggleMode = () => setView(mode === 'normal' ? 'candidate' : 'normal');

  useBoardKeys({ enabled: ticking, selected, onSelect: setSelected, onDigit: enterDigit, onErase: erase, onToggleMode: toggleMode, onUndo: undo });

  const startWalk = (tactic) => {
    setNote(null);
    setWalk({ move: moves[tactic][0], stage: 0, values, struck });
  };
  const pickTactic = (tactic) => {
    startWalk(tactic);
    actionRef.current.focus({ preventScroll: true }); // the list is about to go away
  };
  const applyWalk = () => {
    const { move } = active;
    const switched = move.eliminate && !game.auto;
    act({ type: 'apply', move });
    setWalk(null); // undo restores this exact board, and must not bring the walkthrough back
    if (move.place) setSelected(move.place[0].cell);
    setNote(`Done.${switched ? ' I turned on auto candidates so you can see what was crossed out.' : ''}`);
  };
  const check = (cells) => {
    const wrong = findMistakes(game).filter((cell) => cells.includes(cell)).length;
    act({ type: 'check', cells });
    setNote(wrong === 0 ? 'No mistakes there.' : `${wrong === 1 ? 'One cell is' : `${wrong} cells are`} wrong. Look for the red slash.`);
  };
  const reset = () => {
    act({ type: 'reset' });
    setSeconds(0);
  };
  const next = useMemo(() => puzzleAfter(puzzle), [puzzle]);
  const goToNext = () => navigate(`/sudoku/play/${next.id}`);

  const labelOf = (level) => LEVELS.find(({ id }) => id === level).label;
  const nextLabel = `Next: ${labelOf(next.level)}${next.number === puzzle.number ? '' : `, ${shortDate(next.number)}`}`;
  const tactics = TACTICS.filter(({ level }) => levelIndex(level) <= levelIndex(puzzle.level));
  const simplest = moves && TACTICS.find(({ id }) => moves[id].length > 0);
  const view = coaching ? 'coach' : mode;

  let coach;
  if (active) {
    const { move } = active;
    const last = active.stage === move.stages.length - 1;
    coach = {
      title: move.title,
      step: `${active.stage + 1}/${move.stages.length}`,
      text: stage.text,
      onBack: () => setWalk(active.stage === 0 ? null : { ...active, stage: active.stage - 1 }),
      action: last
        ? { label: move.place ? `Place the ${move.place[0].digit}` : 'Cross out', run: applyWalk }
        : { label: 'Next', run: () => setWalk({ ...active, stage: active.stage + 1 }) },
    };
  } else if (hasMistakes) {
    coach = {
      title: 'Hold on',
      text: 'Something on the board is wrong, so any tactic from here would lead you astray.',
      action: { label: 'Clear the mistakes', run: () => act({ type: 'fix-mistakes' }) },
    };
  } else {
    coach = {
      title: 'Coach',
      text: note ?? 'I can show you the simplest move, or you can pick a tactic.',
      action: { label: 'Show me a move', run: () => startWalk(simplest.id) },
    };
  }

  return (
    <SudokuLayout
      back={{ to: '/sudoku', label: 'Sudoku' }}
      title={<>{labelOf(puzzle.level)} <span className="whitespace-nowrap font-medium text-gray-500">{shortDate(puzzle.number)}</span></>}
      aside={(
        <>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            disabled={solved}
            aria-label={paused ? 'Resume' : 'Pause'}
            className="min-h-[2.75rem] font-mono text-sm tabular-nums hover:underline disabled:no-underline"
          >
            {formatTime(seconds)}
          </button>
          <Menu
            items={[
              { label: 'Check cell', disabled: !ticking, run: () => check([selected]) },
              { label: 'Check puzzle', disabled: !ticking, run: () => check(CELLS) },
              { label: 'Reveal cell', disabled: !ticking, run: () => act({ type: 'reveal', cells: [selected] }) },
              { label: 'Reveal puzzle', disabled: !ticking, run: () => act({ type: 'reveal', cells: CELLS }) },
              { label: 'Start over', run: reset },
              { label: nextLabel, run: goToNext },
              { label: 'Archive', run: () => navigate('/sudoku/archive') },
            ]}
          />
        </>
      )}
      board={(
        <>
          <SudokuBoard
            values={values}
            givens={game.givens}
            marks={active?.move.eliminate ? candidates : marks}
            selected={selected}
            onSelect={setSelected}
            conflicts={conflicts}
            solution={grading ? game.solution : null}
            wrong={game.wrong}
            revealed={game.revealed}
            stage={stage}
            hidden={paused}
          />
          {won && <SudokuCelebration />}
          {paused && (
            <button type="button" onClick={() => setPaused(false)} className="absolute inset-0 z-10 font-display text-3xl font-extrabold uppercase tracking-tight hover:bg-accent-yellow">
              Resume
            </button>
          )}
        </>
      )}
      panel={solved ? (
        <>
          {/* Stands in for the switch at the same height, so the button below stays where it was. */}
          <p role="status" className="mb-4 flex min-h-[3.25rem] items-center justify-center bg-accent-yellow font-display text-xl font-extrabold uppercase tracking-tight">Solved</p>
          <SudokuCoach
            actionRef={actionRef}
            title={formatTime(seconds)}
            text={game.helped ? 'With a little help.' : 'All on your own.'}
            action={{ label: nextLabel, run: goToNext }}
          />
        </>
      ) : (
        <div className={clsx(paused && 'invisible')}>
          <div className="mb-4 grid grid-cols-3 border-2 border-foreground" role="group" aria-label="Panel">
            {VIEWS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => setView(id)}
                className={clsx('min-h-touch text-sm font-bold transition-colors sm:text-base', view === id ? 'bg-foreground text-white' : 'bg-white text-foreground hover:bg-accent-yellow')}
              >
                {label}
              </button>
            ))}
          </div>
          {coaching ? (
            <SudokuCoach {...coach} actionRef={actionRef}>
              {active ? (
                <Link
                  to={`/sudoku/learn/${active.move.tactic}`}
                  state={{ from: `/sudoku/play/${puzzle.id}` }}
                  className="mt-3 inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-gray-600 underline underline-offset-4 hover:text-foreground"
                >
                  Lesson: {getTactic(active.move.tactic).name}
                </Link>
              ) : (
                <SudokuTacticList tactics={tactics} moves={moves} onStart={pickTactic} />
              )}
            </SudokuCoach>
          ) : (
            <>
              <SudokuPad marking={mode === 'candidate'} onDigit={(digit) => enterDigit(digit)} onErase={erase} onUndo={undo} canUndo={game.past.length > 0} counts={counts} />
              <div className="mt-2 flex flex-wrap justify-between gap-x-6">
                <Toggle label="Show right or wrong" checked={grading} onChange={toggleGrading} />
                <Toggle label="Auto candidates" checked={game.auto} onChange={() => act({ type: 'toggle-auto' })} className={mode === 'normal' && 'invisible'} />
              </div>
              <p role="status" className="min-h-[1.5rem] text-sm leading-6 text-gray-700">{note}</p>
            </>
          )}
        </div>
      )}
    />
  );
}

function Toggle({ label, checked, onChange, className }) {
  return (
    <label className={clsx('flex min-h-[2.75rem] cursor-pointer items-center gap-2 text-sm font-semibold', className)}>
      <input type="checkbox" checked={checked} onChange={onChange} className="h-5 w-5 accent-foreground" />
      {label}
    </label>
  );
}

function Menu({ items }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => !root.current.contains(event.target) && setOpen(false);
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button ref={trigger} type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="min-h-[2.75rem] text-sm font-bold hover:underline">
        Menu
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 w-44 border-2 border-foreground bg-white">
          {items.map(({ label, disabled, run }) => (
            <button
              key={label}
              type="button"
              disabled={disabled}
              onClick={() => {
                setOpen(false);
                trigger.current.focus();
                run();
              }}
              className="block min-h-[2.75rem] w-full px-4 text-left text-sm font-medium hover:bg-accent-yellow disabled:text-gray-400 disabled:hover:bg-white"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
