import { Suspense, lazy } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import AppHeader from './components/AppHeader.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import ArenaPage from './routes/ArenaPage.jsx';
import LessonsPage from './routes/LessonsPage.jsx';
import ScenarioPage from './routes/ScenarioPage.jsx';
import FreePlayPage from './routes/FreePlayPage.jsx';
import OnlineLobbyPage from './routes/OnlineLobbyPage.jsx';
import OnlinePlayPage from './routes/OnlinePlayPage.jsx';
import ComingSoonPage from './routes/ComingSoonPage.jsx';
import NotFoundPage from './routes/NotFoundPage.jsx';
import LessonPage from './routes/LessonPage.jsx';
import CoachPage from './routes/CoachPage.jsx';
import { useProfile } from './profile/ProfileContext.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import VersionStamp from './components/VersionStamp.jsx';

// Sudoku is a side room with its own engine and puzzle library, so chess visitors don't download it.
const SudokuPage = lazy(() => import('./routes/SudokuPage.jsx'));
const SudokuArchivePage = lazy(() => import('./routes/SudokuArchivePage.jsx'));
const SudokuPlayPage = lazy(() => import('./routes/SudokuPlayPage.jsx'));
const SudokuLessonPage = lazy(() => import('./routes/SudokuLessonPage.jsx'));

export default function App() {
  const { ready } = useProfile();

  return (
    <div className="min-h-screen bg-white">
      <ErrorBoundary>
        <ScrollToTop />
        <AppHeader />
        {!ready ? (
          <p className="py-20 text-center text-gray-400">Loading…</p>
        ) : (
          <main>
            <Suspense fallback={<div className="min-h-screen" />}>
              <Routes>
                <Route path="/" element={<ArenaPage />} />
                <Route path="/lessons" element={<LessonsPage />} />
                <Route path="/arena" element={<LessonsPage />} />
                <Route path="/training" element={<Navigate to="/lessons" replace />} />
                <Route path="/coach" element={<CoachPage />} />
                <Route path="/study/engine-xray" element={<CoachPage />} />
                <Route path="/my-system" element={<Navigate to="/coach" replace />} />
                <Route path="/my-system/*" element={<Navigate to="/coach" replace />} />
                <Route path="/lesson/*" element={<LessonPage />} />
                <Route path="/glossary" element={<Navigate to="/lessons" replace />} />
                <Route path="/arena/free" element={<FreePlayPage />} />
                <Route path="/arena/online" element={<OnlineLobbyPage />} />
                <Route path="/play/:gameId" element={<OnlinePlayPage />} />
                <Route path="/arena/scenario/*" element={<ScenarioPage />} />
                <Route
                  path="/sudoku"
                  element={(
                    <SudokuPage>
                      {/* The installable app is its own site: installing from here would install the whole academy. */}
                      <a
                        href="https://sudoku-balsakhi.vercel.app/"
                        target="_blank"
                        rel="noreferrer"
                        className="mt-6 flex min-h-[3.5rem] w-full items-center justify-center bg-foreground px-4 text-base font-bold text-white hover:bg-accent-yellow hover:text-foreground"
                      >
                        Get the app: Sudoku Balsakhi
                      </a>
                      <p className="mt-2 text-sm leading-6 text-gray-600">Free, and works offline. The app keeps its own progress.</p>
                    </SudokuPage>
                  )}
                />
                <Route path="/sudoku/archive" element={<SudokuArchivePage />} />
                <Route path="/sudoku/play/:puzzleId" element={<SudokuPlayPage />} />
                <Route path="/sudoku/learn/:tacticId" element={<SudokuLessonPage />} />
                <Route
                  path="/puzzles"
                  element={<ComingSoonPage title="Puzzles" blurb="A puzzle trainer with friendly difficulty levels is coming soon." />}
                />
                <Route
                  path="/reference/:section"
                  element={<ComingSoonPage title="Reference" blurb="Openings, middlegame, endgame, and pawn structure guides are on the way." />}
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
        )}
        <VersionStamp />
      </ErrorBoundary>
    </div>
  );
}
