import { Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from '../../src/components/ErrorBoundary.jsx';
import ScrollToTop from '../../src/components/ScrollToTop.jsx';
import SudokuArchivePage from '../../src/routes/SudokuArchivePage.jsx';
import SudokuLessonPage from '../../src/routes/SudokuLessonPage.jsx';
import SudokuPage from '../../src/routes/SudokuPage.jsx';
import SudokuPlayPage from '../../src/routes/SudokuPlayPage.jsx';
import InstallHint from './InstallHint.jsx';
import { APP_NAME } from './brand.js';

// J-PAL's summary of the study behind the name.
const INSPIRATION = 'https://www.povertyactionlab.org/evaluation/balsakhi-remedial-tutoring-vadodara-and-mumbai-india';

const SAFE_AREA = {
  paddingTop: 'env(safe-area-inset-top)',
  paddingRight: 'env(safe-area-inset-right)',
  paddingBottom: 'env(safe-area-inset-bottom)',
  paddingLeft: 'env(safe-area-inset-left)',
};

// The Sudoku room on its own: the academy's pages without the academy around them. Paths keep the
// /sudoku prefix so the shared pages link to each other the same way in both places.
export default function SudokuApp() {
  return (
    <div className="min-h-screen bg-white" style={SAFE_AREA}>
      <ErrorBoundary>
        <ScrollToTop />
        <main>
          <Routes>
            <Route
              path="/sudoku"
              element={(
                <SudokuPage title={APP_NAME}>
                  <InstallHint />
                  <p className="mt-6 text-sm leading-6 text-gray-600">
                    <em>Balsakhi</em> is Hindi for &ldquo;child&rsquo;s friend&rdquo;. The name was inspired by{' '}
                    <a href={INSPIRATION} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
                      a tutoring program in India
                    </a>
                    .
                  </p>
                </SudokuPage>
              )}
            />
            <Route path="/sudoku/archive" element={<SudokuArchivePage />} />
            <Route path="/sudoku/play/:puzzleId" element={<SudokuPlayPage />} />
            <Route path="/sudoku/learn/:tacticId" element={<SudokuLessonPage />} />
            <Route path="*" element={<Navigate to="/sudoku" replace />} />
          </Routes>
        </main>
      </ErrorBoundary>
    </div>
  );
}
