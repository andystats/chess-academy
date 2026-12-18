import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  CheckCircle2,
  ArrowRight,
  Swords,
  Cpu,
  Globe,
  Github,
  BrainCircuit,
  Users,
  BookOpen,
  Clock,
} from 'lucide-react';
import { listScenarios, listLessons, getContent } from '../content/registry.js';
import { useProfile } from '../profile/ProfileContext.jsx';
import Badge from '../components/ui/Badge.jsx';
import ArenaRoadmapFlipCard from '../components/ArenaRoadmapFlipCard.jsx';

const StylizedKingScene = lazy(() => import('../components/StylizedKingScene.jsx'));

// Strip the "scenarios/" id prefix to build the route, mirroring how lesson ids map to /lesson/*.
const scenarioSlug = (scenario) => scenario.id.replace(/^scenarios\//, '');

const LESSON_TRACK_FILTERS = [
  { id: 'all', label: 'All Lessons' },
  { id: 'habits', label: 'Thinking Habits' },
  { id: 'classics', label: 'Classical Strategy' },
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
      className="tao-card tao-card-hover group flex min-h-[13.5rem] flex-col gap-2.5 p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <Badge tone={isHabit ? 'brand' : 'neutral'}>
          {isHabit ? 'Thinking Habit' : 'Classical Strategy'}
        </Badge>
        <div className="flex items-center gap-2">
          {lesson.estMinutes && (
            <span className="inline-flex items-center gap-1 font-mono text-[0.65rem] font-bold uppercase text-gray-400">
              <Clock size={12} aria-hidden="true" /> {lesson.estMinutes}m
            </span>
          )}
          {done && <CheckCircle2 className="shrink-0 text-correct" size={19} aria-label="Completed" />}
        </div>
      </div>

      <h3 className="font-display text-xl font-bold uppercase tracking-tight text-foreground group-hover:text-brand-600">
        {lesson.title}
      </h3>
      {lesson.subtitle && <p className="text-sm font-semibold text-brand-600">{lesson.subtitle}</p>}
      {lesson.summary && <p className="text-sm leading-6 text-gray-600">{lesson.summary}</p>}

      <div className="mt-auto flex items-center justify-between gap-3 pt-2">
        {inProgress && totalSteps > 0 ? (
          <span className="font-mono text-[0.65rem] font-bold uppercase text-amber-700">
            Step {Math.min(completedSteps, totalSteps)} / {totalSteps}
          </span>
        ) : (
          <span className="font-mono text-[0.65rem] font-bold uppercase text-gray-400">
            {totalSteps} interactive steps
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-1 font-mono text-xs font-bold uppercase text-brand-600">
          {done ? 'Review' : inProgress ? 'Continue' : 'Start'} <ArrowRight size={14} aria-hidden="true" />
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
      className="tao-card tao-card-hover group flex min-h-[14rem] flex-col gap-3 p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-bold uppercase tracking-tight text-foreground group-hover:text-brand-600">
          {scenario.title}
        </h3>
        {done && <CheckCircle2 className="shrink-0 text-correct" size={20} aria-label="Completed" />}
      </div>
      {scenario.subtitle && <p className="text-sm font-semibold text-brand-600">{scenario.subtitle}</p>}
      {scenario.summary && <p className="text-sm leading-6 text-gray-600">{scenario.summary}</p>}
      <div className="mt-auto flex items-center justify-between gap-3">
        {lesson && <Badge tone="brand">{lesson.title}</Badge>}
        <span className="ml-auto inline-flex items-center gap-1 font-mono text-xs font-bold uppercase text-brand-600">
          {done ? 'Replay' : 'Play'} <ArrowRight size={14} aria-hidden="true" />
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
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wide text-brand-600">Open-source chess room</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase leading-tight tracking-tight text-foreground md:text-6xl">
            Chess Academy <span className="font-book italic font-semibold normal-case tracking-normal text-brand-500">Arena</span>
          </h1>
          <div className="gradient-divider mt-5 w-24" />
          <p className="mt-5 max-w-3xl text-base leading-7 text-gray-700 md:text-lg md:leading-8">
            A calm, practical chess study room in your browser: live position evaluation and pre-move
            cues while you think, step-by-step assessment of every move before the AI replies, interactive
            strategy lessons, and invite-link online games.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to="/coach" className="tao-btn-primary">
              <BrainCircuit size={18} aria-hidden="true" /> Play with Live Coach
            </Link>
            <Link to="/arena/free" className="tao-btn-ghost">
              <Cpu size={18} aria-hidden="true" /> Free Play vs Engine
            </Link>
            <Link to="/arena/online" className="tao-btn-ghost">
              <Globe size={18} aria-hidden="true" /> Play a friend
            </Link>
            <a
              href="https://github.com/andystats/chess-academy"
              className="tao-btn-ghost"
              target="_blank"
              rel="noreferrer"
            >
              <Github size={18} aria-hidden="true" /> GitHub
            </a>
          </div>
        </div>
        <div className="mx-auto w-full max-w-64 overflow-hidden lg:justify-self-end">
          <Suspense fallback={<div className="h-44 w-full md:h-52" aria-hidden="true" />}>
            <StylizedKingScene className="h-44 w-full md:h-52" />
          </Suspense>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-12 sm:grid-cols-2 lg:grid-cols-4">
        <ArenaModeLink
          to="/coach"
          icon={<BrainCircuit className="shrink-0 text-brand-500" size={30} aria-hidden="true" />}
          title="Live Engine & AI Coach"
          text="See your live position evaluation and what to look for, get graded on your move, then hit Opponent Move for the AI."
        />
        <ArenaModeLink
          to="/coach?side=both"
          icon={<Users className="shrink-0 text-brand-500" size={30} aria-hidden="true" />}
          title="Two-Sided Analysis Lab"
          text="Play both sides freely to test openings, middlegames, or endgames with live Depth 15+ candidate lines."
        />
        <ArenaModeLink
          to="/arena/free"
          icon={<Cpu className="shrink-0 text-brand-500" size={30} aria-hidden="true" />}
          title="Free Play vs Engine"
          text="Pick a side and strength, load any legal FEN, and play a continuous unassisted game against Stockfish."
        />
        <ArenaModeLink
          to="/arena/online"
          icon={<Globe className="shrink-0 text-brand-500" size={30} aria-hidden="true" />}
          title="Play a Friend Online"
          text="Real-time games over an invite link — standard chess or Duck variants, with live chat."
        />
      </section>

      {/* Guided Interactive Lessons — previously hidden across 13 authored lesson modules */}
      <section className="border-t-3 border-foreground bg-[#fbfaf4] paper-texture">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="text-brand-500" size={22} aria-hidden="true" />
                <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-foreground">
                  Guided lessons: what to look for
                </h2>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
                Short, hands-on board walkthroughs teaching pre-move checklists (<em>Checks, Captures, Threats</em>,{' '}
                <em>Prophylaxis</em>) and core strategic motifs ({completedLessonsCount} of {lessons.length} completed).
              </p>
            </div>

            <div className="inline-flex self-start border-2 border-foreground bg-white" role="group" aria-label="Filter lessons by track">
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
                      : 'text-gray-700 hover:bg-brand-50',
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleLessons.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-t-3 border-foreground bg-brand-50/40">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="mb-8 flex items-center gap-2">
            <Swords className="text-brand-500" size={22} aria-hidden="true" />
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-foreground">Practice positions</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

function ArenaModeLink({ to, icon, title, text }) {
  return (
    <Link
      to={to}
      className="tao-card group flex flex-col justify-between gap-4 p-5 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard-brand"
    >
      <div className="flex items-center justify-between gap-3">
        {icon}
        <ArrowRight className="shrink-0 text-gray-300 transition-colors group-hover:text-brand-500" size={22} aria-hidden="true" />
      </div>
      <div>
        <h2 className="font-display text-xl font-bold uppercase tracking-tight text-foreground group-hover:text-brand-600">
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-gray-600">{text}</p>
      </div>
    </Link>
  );
}
