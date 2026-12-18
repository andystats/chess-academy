import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { listScenarios, listLessons, getContent } from '../content/registry.js';
import { useProfile } from '../profile/ProfileContext.jsx';
import ArenaRoadmapFlipCard from '../components/ArenaRoadmapFlipCard.jsx';

const StylizedKingScene = lazy(() => import('../components/StylizedKingScene.jsx'));

const scenarioSlug = (scenario) => scenario.id.replace(/^scenarios\//, '');

const LESSON_TRACK_FILTERS = [
  { id: 'all', label: 'All Lessons' },
  { id: 'habits', label: 'Thinking Habits' },
  { id: 'classics', label: 'Classical Strategy' },
];

const MODES = [
  {
    index: '01 / AI + BOOKS',
    to: '/coach',
    title: 'Live Chess Coach',
    text: 'AI robot trained on chess books. Evaluates while you think, grades your move, then waits for you.',
  },
  {
    index: '02 / SANDBOX',
    to: '/coach?side=both',
    title: 'Two-Sided Analysis',
    text: 'Move both sides freely with live Depth 15+ evaluation and candidate lines.',
  },
  {
    index: '03 / ENGINE',
    to: '/arena/free',
    title: 'Stockfish Free Play',
    text: 'Unassisted match at your chosen rating, from the start or any custom FEN.',
  },
  {
    index: '04 / MULTIPLAYER',
    to: '/arena/online',
    title: 'Online Salon',
    text: 'Play a friend or watch live games — Standard, Duck Chess, and Duck Decay.',
  },
];

function LessonCard({ lesson }) {
  const { getLessonProgress } = useProfile();
  const progress = getLessonProgress(lesson);
  const done = progress.status === 'complete';
  const completedSteps = progress.completedStepIds?.length ?? 0;
  const totalSteps = lesson.body?.steps?.length ?? 0;
  const inProgress = !done && completedSteps > 0;
  const isHabit = lesson.track === 'habits';

  return (
    <Link
      to={`/lesson/${lesson.id}`}
      className="tao-card tao-card-hover group flex flex-col justify-between gap-3 p-5"
    >
      <div>
        <div className="flex items-center justify-between gap-2 font-mono text-[0.65rem] font-bold uppercase tracking-wider text-gray-500">
          <span>{isHabit ? 'Habit' : 'Classical'}</span>
          <span className="inline-flex items-center gap-1.5">
            {lesson.estMinutes ? `${lesson.estMinutes}m` : null}
            {done && <CheckCircle2 className="shrink-0 text-correct" size={16} aria-label="Completed" />}
          </span>
        </div>

        <h3 className="mt-2 font-display text-lg font-bold uppercase tracking-tight text-foreground group-hover:text-brand-600">
          {lesson.title}
        </h3>
        {lesson.summary && <p className="mt-1.5 text-sm leading-6 text-gray-600">{lesson.summary}</p>}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-3 font-mono text-[0.65rem] font-bold uppercase">
        <span className={inProgress ? 'text-amber-700' : 'text-gray-400'}>
          {inProgress && totalSteps > 0
            ? `Step ${Math.min(completedSteps, totalSteps)}/${totalSteps}`
            : `${totalSteps} steps`}
        </span>
        <span className="inline-flex items-center gap-1 text-foreground group-hover:text-brand-600">
          {done ? 'Review' : inProgress ? 'Continue' : 'Start'} <ArrowRight size={13} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

function ScenarioCard({ scenario }) {
  const { getLessonProgress } = useProfile();
  const done = getLessonProgress(scenario).status === 'complete';
  const lesson = scenario.body.relatedLesson ? getContent(scenario.body.relatedLesson) : null;

  return (
    <Link
      to={`/arena/scenario/${scenarioSlug(scenario)}`}
      className="tao-card tao-card-hover group flex flex-col justify-between gap-3 p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-bold uppercase tracking-tight text-foreground group-hover:text-brand-600">
            {scenario.title}
          </h3>
          {done && <CheckCircle2 className="shrink-0 text-correct" size={17} aria-label="Completed" />}
        </div>
        {scenario.summary && <p className="mt-1.5 text-sm leading-6 text-gray-600">{scenario.summary}</p>}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-3 font-mono text-[0.65rem] font-bold uppercase">
        <span className="truncate text-gray-400">{lesson ? lesson.title : 'Scenario'}</span>
        <span className="shrink-0 inline-flex items-center gap-1 text-foreground group-hover:text-brand-600">
          {done ? 'Replay' : 'Play'} <ArrowRight size={13} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default function ArenaPage() {
  const scenarios = listScenarios();
  const lessons = listLessons();
  const { getLessonProgress } = useProfile();
  const [lessonTrack, setLessonTrack] = useState('all');

  const visibleLessons = useMemo(
    () =>
      lessonTrack === 'all'
        ? lessons
        : lessons.filter((lesson) => lesson.track === lessonTrack),
    [lessons, lessonTrack],
  );

  const completedLessonsCount = lessons.filter(
    (lesson) => getLessonProgress(lesson).status === 'complete',
  ).length;

  return (
    <div className="bg-white">
      {/* Minimalist Hero — single statement, no duplicate CTA buttons */}
      <section className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-gray-500">
            Study &amp; Play Room
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase leading-none tracking-tight text-foreground md:text-6xl">
            Chess Academy
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-gray-600">
            Pre-move evaluation while you think, move-by-move coaching grounded in classical chess
            books, hands-on strategy lessons, and live multiplayer.
          </p>
        </div>
        <div className="hidden w-full max-w-48 overflow-hidden lg:block lg:justify-self-end">
          <Suspense fallback={<div className="h-36 w-full" aria-hidden="true" />}>
            <StylizedKingScene className="h-36 w-full" />
          </Suspense>
        </div>
      </section>

      {/* Single Primary Mode Grid (zero duplicate links) */}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-10 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map((mode) => (
          <Link
            key={mode.to}
            to={mode.to}
            className="tao-card tao-card-hover group flex flex-col justify-between gap-5 p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  {mode.index}
                </span>
                <ArrowRight
                  className="shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  size={16}
                  aria-hidden="true"
                />
              </div>
              <h2 className="mt-3 font-display text-xl font-bold uppercase tracking-tight text-foreground">
                {mode.title}
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-gray-600">{mode.text}</p>
            </div>
          </Link>
        ))}
      </section>

      {/* Guided Interactive Lessons */}
      <section className="border-t-3 border-foreground bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-foreground sm:text-3xl">
                Guided lessons: what to look for
              </h2>
              <p className="mt-1 font-mono text-xs uppercase tracking-wider text-gray-500">
                {completedLessonsCount} / {lessons.length} completed
              </p>
            </div>

            <div
              className="inline-flex self-start border-2 border-foreground bg-white"
              role="group"
              aria-label="Filter lessons by track"
            >
              {LESSON_TRACK_FILTERS.map((filter, idx) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setLessonTrack(filter.id)}
                  aria-pressed={lessonTrack === filter.id}
                  className={clsx(
                    'min-h-9 px-3 font-mono text-xs font-bold uppercase transition-colors',
                    idx > 0 && 'border-l-2 border-foreground',
                    lessonTrack === filter.id
                      ? 'bg-foreground text-white'
                      : 'text-gray-700 hover:bg-gray-100',
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleLessons.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} />
            ))}
          </div>
        </div>
      </section>

      {/* Practice Positions */}
      <section className="border-t-3 border-foreground bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-foreground sm:text-3xl">
              Practice positions
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {scenarios.map((scenario) => (
              <ScenarioCard key={scenario.id} scenario={scenario} />
            ))}
          </div>
        </div>
      </section>

      <ArenaRoadmapFlipCard />
    </div>
  );
}
