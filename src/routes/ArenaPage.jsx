import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import SudokuSidecar from '../components/SudokuSidecar.jsx';
import { SalonAvatarToken } from '../components/ChessSalonRoom.jsx';

const StylizedKingScene = lazy(() => import('../components/StylizedKingScene.jsx'));

const PATHWAYS = [
  {
    id: 'solo',
    glyph: 'robot',
    delayClass: 'salon-delay-1',
    to: '/arena/free',
    title: 'Play by yourself',
    detail: 'Unassisted match against the Stockfish robot at your chosen rating.',
  },
  {
    id: 'friend',
    glyph: 'human',
    delayClass: 'salon-delay-2',
    to: '/arena/online',
    title: 'Play with a friend',
    detail: 'Enter the Chess Salon to open a table, share an invite link, or watch live boards.',
  },
  {
    id: 'live-coach',
    glyph: 'coach',
    delayClass: '',
    to: '/coach',
    title: 'Live training sesh',
    tag: 'AI + Book',
    detail: 'Play with the book-trained robot coach evaluating while you think and grading each move.',
    secondary: { to: '/coach?side=both', label: 'Two-sided sandbox' },
  },
  {
    id: 'bookish',
    glyph: 'book',
    delayClass: 'salon-delay-3',
    to: '/lessons',
    title: 'Bookish training sesh',
    detail: '13 short interactive chapters and 6 board drills on classical chess habits.',
  },
];

export default function ArenaPage() {
  return (
    <div className="bg-white">
      <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-3xl flex-col justify-between px-5 py-10 sm:py-16">
        <div>
          {/* Un-boxed asymmetric header with floating King sculpture */}
          <div className="flex items-end justify-between gap-6 pb-8 sm:pb-12">
            <div>
              <h1 className="font-display text-4xl font-extrabold uppercase leading-none tracking-tight text-foreground sm:text-6xl">
                Chess Academy
              </h1>
              <p className="mt-3 text-sm text-gray-500 sm:text-base">
                Where do you want to sit down?
              </p>
            </div>
            <div className="hidden w-28 shrink-0 sm:block">
              <Suspense fallback={<div className="h-24 w-full" aria-hidden="true" />}>
                <StylizedKingScene className="h-24 w-full" />
              </Suspense>
            </div>
          </div>

          {/* Four open typographic pathways — zero rectangular cards */}
          <nav aria-label="Choose how to play or train" className="divide-y divide-gray-200 border-t border-foreground">
            {PATHWAYS.map((item) => (
              <div key={item.id} className="py-5 sm:py-6">
                <Link
                  to={item.to}
                  className="group flex items-start gap-4 focus:outline-none sm:items-center sm:gap-5"
                >
                  <SalonAvatarToken
                    kind={item.glyph}
                    size={40}
                    delayClass={item.delayClass}
                    className="mt-0.5 sm:mt-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h2 className="font-display text-xl font-bold uppercase tracking-tight text-foreground transition-colors group-hover:text-brand-600 sm:text-2xl">
                        {item.title}
                      </h2>
                      {item.tag && (
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400">
                          ({item.tag})
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm leading-6 text-gray-500">{item.detail}</p>
                  </div>
                  <ArrowRight
                    size={18}
                    aria-hidden="true"
                    className="mt-1.5 shrink-0 text-gray-300 transition-all group-hover:translate-x-1 group-hover:text-foreground sm:mt-0"
                  />
                </Link>

                {item.secondary && (
                  <div className="mt-2 pl-14 sm:pl-[3.75rem]">
                    <Link
                      to={item.secondary.to}
                      className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-gray-400 transition-colors hover:text-foreground"
                    >
                      or open {item.secondary.label}
                      <ArrowRight size={11} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </nav>

          {/* The sidecar: a margin note, not a fifth pathway */}
          <Link to="/sudoku" className="group mt-8 flex flex-col items-start gap-4 sm:ml-auto sm:w-fit sm:flex-row sm:items-center sm:gap-6">
            <SudokuSidecar className="h-20 w-[8.25rem]" />
            <div className="max-w-xs">
              <p className="font-book text-lg italic leading-7 text-gray-700">
                P.S. The knight got a sidecar. Hop in for some Sudoku, with a coach who explains every trick.
              </p>
              <span className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-gray-500 transition-colors group-hover:text-foreground">
                Ride along <ArrowRight size={11} aria-hidden="true" />
              </span>
            </div>
          </Link>
        </div>

        {/* Quiet 1-line colophon — no boxed footer */}
        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 pt-4 font-mono text-[11px] uppercase tracking-wider text-gray-400">
          <span>Open source · MIT / CC-BY-SA</span>
          <a
            href="https://github.com/andystats/chess-academy"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-gray-500 transition-colors hover:text-foreground"
          >
            GitHub
            <ArrowUpRight size={12} aria-hidden="true" />
          </a>
        </footer>
      </div>
    </div>
  );
}
