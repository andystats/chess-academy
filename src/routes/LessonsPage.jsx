import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Check } from 'lucide-react';
import { listScenarios, listLessons, getContent } from '../content/registry.js';
import { useProfile } from '../profile/ProfileContext.jsx';

const scenarioSlug = (scenario) => scenario.id.replace(/^scenarios\//, '');

const LESSON_TRACK_FILTERS = [
  { id: 'all', label: 'All Lessons' },
  { id: 'habits', label: 'Thinking Habits' },
  { id: 'classics', label: 'Classical Strategy' },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export default function LessonsPage() {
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
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-4xl px-5 py-10 sm:py-14">
        {/* Bookish Table-of-Contents Header — zero rectangular cards */}
        <header className="flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-gray-400">
              Bookish Training · {completedLessonsCount} of {lessons.length} completed
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-extrabold uppercase tracking-tight text-foreground sm:text-4xl">
              Guided lessons: what to look for
            </h1>
          </div>

          {/* Un-boxed underline filter tabs */}
          <div
            className="flex flex-wrap items-center gap-5"
            role="group"
            aria-label="Filter lessons by track"
          >
            {LESSON_TRACK_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setLessonTrack(filter.id)}
                aria-pressed={lessonTrack === filter.id}
                className={clsx(
                  'border-b-2 pb-1 font-mono text-xs font-bold uppercase tracking-wider transition-colors',
                  lessonTrack === filter.id
                    ? 'border-foreground text-foreground'
                    : 'border-transparent text-gray-400 hover:text-foreground',
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </header>

        {/* Chapter Index List — hairline rows like a printed book's contents */}
        <ol className="divide-y divide-gray-200 border-t border-foreground">
          {visibleLessons.map((lesson, idx) => {
            const progress = getLessonProgress(lesson);
            const done = progress.status === 'complete';
            const completedSteps = progress.completedStepIds?.length ?? 0;
            const totalSteps = lesson.body?.steps?.length ?? 0;
            const inProgress = !done && completedSteps > 0;
            const chapterNum = String(idx + 1).padStart(2, '0');

            return (
              <li key={lesson.id}>
                <Link
                  to={`/lesson/${lesson.id}`}
                  className="group flex items-baseline gap-4 py-4 transition-colors sm:gap-6 sm:py-5"
                >
                  <span className="w-7 shrink-0 font-mono text-xs font-bold text-gray-400">
                    {chapterNum}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h3 className="font-display text-lg font-bold uppercase tracking-tight text-foreground transition-colors group-hover:text-brand-600">
                        {lesson.title}
                      </h3>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-gray-400">
                        {lesson.track === 'habits' ? 'Habit' : 'Classical'}
                        {lesson.estMinutes ? ` · ${lesson.estMinutes}m` : ''}
                        {inProgress && totalSteps > 0
                          ? ` · Step ${Math.min(completedSteps, totalSteps)}/${totalSteps}`
                          : totalSteps > 0
                            ? ` · ${totalSteps} steps`
                            : ''}
                      </span>
                    </div>
                    {lesson.summary && (
                      <p className="mt-0.5 text-sm leading-6 text-gray-500">{lesson.summary}</p>
                    )}
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-gray-400 transition-colors group-hover:text-foreground">
                    {done ? (
                      <>
                        <Check size={14} className="text-correct" aria-label="Completed" />
                        <span className="hidden sm:inline">Review</span>
                      </>
                    ) : (
                      <>
                        <span className="hidden sm:inline">{inProgress ? 'Continue' : 'Read'}</span>
                        <ArrowRight
                          size={14}
                          aria-hidden="true"
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        {/* Practice Positions — same un-boxed printed drill list */}
        <section className="mt-14">
          <h2 className="pb-4 font-display text-2xl font-extrabold uppercase tracking-tight text-foreground">
            Practice positions
          </h2>
          <ol className="divide-y divide-gray-200 border-t border-foreground">
            {scenarios.map((scenario, idx) => {
              const done = getLessonProgress(scenario).status === 'complete';
              const related = scenario.body.relatedLesson
                ? getContent(scenario.body.relatedLesson)
                : null;

              return (
                <li key={scenario.id}>
                  <Link
                    to={`/arena/scenario/${scenarioSlug(scenario)}`}
                    className="group flex items-baseline gap-4 py-4 transition-colors sm:gap-6 sm:py-5"
                  >
                    <span className="w-7 shrink-0 font-mono text-xs font-bold text-gray-400">
                      {ROMAN[idx] || idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="font-display text-lg font-bold uppercase tracking-tight text-foreground transition-colors group-hover:text-brand-600">
                          {scenario.title}
                        </h3>
                        {related && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-gray-400">
                            {related.title}
                          </span>
                        )}
                      </div>
                      {scenario.summary && (
                        <p className="mt-0.5 text-sm leading-6 text-gray-500">{scenario.summary}</p>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-gray-400 transition-colors group-hover:text-foreground">
                      {done ? (
                        <>
                          <Check size={14} className="text-correct" aria-label="Completed" />
                          <span className="hidden sm:inline">Replay</span>
                        </>
                      ) : (
                        <>
                          <span className="hidden sm:inline">Drill</span>
                          <ArrowRight
                            size={14}
                            aria-hidden="true"
                            className="transition-transform group-hover:translate-x-0.5"
                          />
                        </>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
