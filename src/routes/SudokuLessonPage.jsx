import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import SudokuBoard from '../components/SudokuBoard.jsx';
import SudokuCoach from '../components/SudokuCoach.jsx';
import SudokuLayout from '../components/SudokuLayout.jsx';
import SudokuPad from '../components/SudokuPad.jsx';
import { CELLS, cellName, computeCandidates, has, solveAll } from '../sudoku/grid.js';
import { TACTICS, getTactic } from '../sudoku/guide.js';
import { lessonPositions, nextPuzzle } from '../sudoku/library.js';
import { markLessonDone } from '../sudoku/saves.js';
import { findMoves } from '../sudoku/tactics.js';
import { useBoardKeys } from '../sudoku/useBoardKeys.js';
import NotFoundPage from './NotFoundPage.jsx';

const NO_MARKS = CELLS.map(() => 0);
const includesPair = (pairs, cell, digit) => (pairs ?? []).some((pair) => pair.cell === cell && pair.digit === digit);

export default function SudokuLessonPage() {
  const tactic = getTactic(useParams().tacticId);
  if (!tactic) return <NotFoundPage />;
  return <SudokuLesson tactic={tactic} />;
}

// The state a position opens with. The example starts on the idea (stage -1); a try starts blank.
const openPosition = (tacticId, position) => ({ tacticId, position, walk: null, stage: -1, found: false, feedback: null, selected: null });

function SudokuLesson({ tactic }) {
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const [saved, setState] = useState(() => openPosition(tactic.id, 0));
  // Moving to another lesson keeps this component mounted (so focus stays on the button) and
  // simply starts over.
  const state = saved.tacticId === tactic.id ? saved : openPosition(tactic.id, 0);
  const { position, stage, found, feedback } = state;
  const update = (changes) => setState({ ...state, ...changes });

  const positions = useMemo(() => lessonPositions(tactic.id), [tactic]);
  const { values, struck } = positions[position];
  const candidates = useMemo(() => computeCandidates(values, struck), [values, struck]);
  const moves = useMemo(() => findMoves(tactic.id, values, candidates), [tactic, values, candidates]);
  const solution = useMemo(() => solveAll(values, 1)[0], [values]);

  const isExample = position === 0;
  const isLastPosition = position === positions.length - 1;
  const places = Boolean(moves[0].place);
  const move = state.walk ?? (isExample ? moves[0] : null);
  const trying = !move;
  const lastStage = move ? move.stages.length - 1 : 0;
  const selected = state.selected ?? CELLS.find((cell) => !values[cell]);
  const setSelected = (cell) => update({ selected: cell });
  const finish = () => isLastPosition && markLessonDone(tactic.id);

  const tryDigit = (digit) => {
    if (!trying) return;
    const name = cellName(selected);
    const match = moves.find((option) => includesPair(places ? option.place : option.eliminate, selected, digit));
    if (match) {
      finish();
      update({ walk: match, stage: match.stages.length - 1, found: true });
      return;
    }
    let reply;
    if (values[selected]) reply = `${name} is already filled. Pick an empty cell.`;
    else if (!places && !has(candidates[selected], digit)) reply = `There is no ${digit} left in ${name}. Pick a pencil mark that is still there.`;
    else if (places) {
      reply = solution[selected] === digit
        ? `${digit} is right for ${name}, but this tactic doesn't prove it yet. Look for a place where it does.`
        : `${name} is not ${digit}. Have another look.`;
    } else {
      reply = solution[selected] === digit
        ? `Careful: ${digit} is the answer for ${name}, so it has to stay.`
        : `That ${digit} does go in the end, but not because of this tactic. Keep looking.`;
    }
    update({ feedback: reply });
  };
  useBoardKeys({ selected, onSelect: setSelected, onDigit: tryDigit });

  const index = TACTICS.indexOf(tactic);
  const nextTactic = TACTICS[index + 1];
  const goToStage = (next) => {
    if (next === lastStage) finish();
    update({ stage: next });
  };

  let action;
  if (trying) action = { label: 'Show me', run: () => update({ walk: moves[0], stage: 0 }) };
  else if (stage < lastStage) action = { label: 'Next', run: () => goToStage(stage + 1) };
  else if (!isLastPosition) action = { label: isExample ? 'Your turn' : 'Next one', run: () => setState(openPosition(tactic.id, position + 1)) };
  else if (nextTactic) action = { label: `Next tactic: ${nextTactic.name}`, run: () => navigate(`/sudoku/learn/${nextTactic.id}`, { state: { from } }) };
  else action = { label: 'Finish the tour', run: () => navigate('/sudoku') };

  let text = move?.stages[stage]?.text ?? tactic.intro;
  if (trying) {
    text = feedback ?? (places
      ? 'Find a cell this tactic solves. Select it, then enter the number.'
      : 'Find a pencil mark this tactic removes. Select its cell, then enter the number to cross it out.');
  }
  const firstStage = isExample ? -1 : 0;
  const title = trying ? 'Your turn' : (found && 'You found it') || (stage === -1 ? 'The idea' : move.title);
  const practice = nextPuzzle(tactic.level === 'easy' ? ({ level }) => level === 'easy' : ({ needs }) => needs.includes(tactic.id));

  return (
    <SudokuLayout
      back={from ? { to: from, label: 'Back to your puzzle' } : { to: '/sudoku', label: 'Sudoku' }}
      title={tactic.name}
      aside={<span className="font-mono text-sm">{index + 1}/{TACTICS.length}</span>}
      board={(
        <SudokuBoard
          values={values}
          givens={values}
          marks={places ? NO_MARKS : candidates}
          selected={selected}
          onSelect={setSelected}
          stage={move ? move.stages[stage] ?? {} : null}
        />
      )}
      panel={(
        <>
          <div className="mb-4 grid grid-cols-4 border-2 border-foreground" role="group" aria-label="Lesson parts">
            {positions.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === position}
                onClick={() => setState(openPosition(tactic.id, i))}
                className={clsx('min-h-touch text-sm font-bold transition-colors sm:text-base', i === position ? 'bg-foreground text-white' : 'bg-white text-foreground hover:bg-accent-yellow')}
              >
                {i === 0 ? 'Example' : `Try ${i}`}
              </button>
            ))}
          </div>
          <SudokuCoach
            title={title}
            step={move && stage >= 0 ? `${stage + 1}/${lastStage + 1}` : null}
            text={text}
            action={action}
            onBack={move && !found && stage > firstStage ? () => goToStage(stage - 1) : null}
          >
            {trying && (
              <>
                <div className="mt-4"><SudokuPad marking={!places} onDigit={tryDigit} /></div>
                <p className="mt-4 text-sm leading-6 text-gray-600">Tip: {tactic.tip}</p>
              </>
            )}
            {isLastPosition && !trying && stage === lastStage && (
              <Link to={`/sudoku/play/${practice.id}`} className="mt-3 inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-gray-600 underline underline-offset-4 hover:text-foreground">
                Or play a puzzle that needs it
              </Link>
            )}
          </SudokuCoach>
        </>
      )}
    />
  );
}
