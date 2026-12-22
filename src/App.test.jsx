import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { freshProgress } from './profile/progress.js';

const profileMocks = vi.hoisted(() => ({
  recordLessonProgress: vi.fn(),
}));

vi.mock('./profile/ProfileContext.jsx', () => ({
  useProfile: () => ({
    ready: true,
    recordLessonProgress: profileMocks.recordLessonProgress,
    getLessonProgress: () => freshProgress('test'),
  }),
}));

vi.mock('./components/BoardPanel.jsx', () => ({
  default: ({ fen }) => <div data-testid="study-board" data-fen={fen} />,
}));

vi.mock('./engine/useStockfish.js', () => ({
  useStockfish: () => ({
    ready: true,
    error: null,
    requestMove: vi.fn(() => new Promise(() => {})),
    setStrength: vi.fn(),
    interrupt: vi.fn(),
  }),
}));

vi.mock('./engine/useStockfishAnalysis.js', () => ({
  useStockfishAnalysis: ({ fen }) => ({
    fen,
    status: 'complete',
    learnerSide: 'white',
    depthSnapshots: [],
    staticEvaluation: null,
    bestMove: null,
    error: null,
    cached: false,
    cancel: vi.fn(),
    retry: vi.fn(),
  }),
}));

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('application routes', () => {
  beforeEach(() => {
    profileMocks.recordLessonProgress.mockClear();
    window.scrollTo = vi.fn(); // jsdom does not implement it
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the Live Chess Coach route and redirects legacy /my-system links to /coach', () => {
    renderAt('/my-system');
    expect(screen.getByRole('heading', { level: 1, name: /Live Chess Coach/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /What to Think About Now/i })).toBeInTheDocument();
  });

  it('renders a scenario lesson, resolves its inline glossary term, advances, and records progress', async () => {
    renderAt('/lesson/classics/the-center');

    expect(await screen.findByRole('heading', { level: 1, name: 'Meet the center' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bookish Training/i })).toHaveAttribute('href', '/lessons');

    fireEvent.click(screen.getByRole('button', { name: 'center' }));
    expect(
      screen.getByText('The four squares in the middle of the board: e4, d4, e5, and d5.'),
    ).toBeInTheDocument();

    await waitFor(() => expect(profileMocks.recordLessonProgress).toHaveBeenCalled());
    const [lesson, updateProgress] = profileMocks.recordLessonProgress.mock.calls[0];
    const progress = updateProgress(freshProgress('test'), 1234);
    expect(lesson.id).toBe('classics/the-center');
    expect(progress.completedStepIds).toContain('intro');
    expect(progress.updatedAt).toBe(1234);

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Grab a center square' })).toBeInTheDocument();
  });

  it('renders the super-minimal landing crossroads at / and the chapter lessons index at /lessons', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 2, name: /Play by yourself/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Play with a friend/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Live training sesh/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Bookish training sesh/i })).toBeInTheDocument();

    cleanup();
    renderAt('/lessons');
    expect(
      screen.getByRole('heading', { name: /Guided lessons: what to look for/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Checks, Captures, Threats' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Prophylaxis' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thinking Habits' }));
    expect(
      screen.getByRole('heading', { level: 3, name: 'Checks, Captures, Threats' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 3, name: 'Overprotection' }),
    ).not.toBeInTheDocument();
  });

  it('opens the Sudoku room from the landing page tagline and walks a tactic through on the board', async () => {
    localStorage.clear();
    renderAt('/');
    fireEvent.click(screen.getByRole('link', { name: 'Now with a Sudoku academy' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sudoku' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'skip the basics' })).toHaveAttribute('href', '/sudoku/learn/locked');
    expect(screen.getByRole('link', { name: /Get the app/ })).toHaveAttribute('href', 'https://sudoku-balsakhi.vercel.app/');

    fireEvent.click(screen.getByRole('link', { name: /^Easy\s*Play/ }));
    expect(await screen.findByRole('heading', { level: 1, name: /^Easy/ })).toBeInTheDocument();
    const emptyCells = () => screen.getAllByRole('gridcell', { name: /empty/ }).length;
    const before = emptyCells();

    // The same button all the way through: it never unmounts, so focus and position hold still.
    fireEvent.click(screen.getByRole('button', { name: 'Coach' }));
    const button = screen.getByRole('button', { name: 'Show me a move' });
    fireEvent.click(button);
    while (button.textContent === 'Next') fireEvent.click(button);
    expect(button).toHaveTextContent(/^Place the/);
    fireEvent.click(button);
    expect(button).toHaveTextContent('Show me a move');
    expect(emptyCells()).toBe(before - 1);

    fireEvent.keyDown(window, { key: 'z', metaKey: true });
    expect(emptyCells()).toBe(before);
  });

  it('hands the board over after the worked example in a Sudoku lesson', async () => {
    renderAt('/sudoku/learn/x-wing');
    expect(await screen.findByRole('heading', { level: 1, name: 'X-Wing' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try 1' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Your turn' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    expect(screen.getByRole('heading', { level: 2, name: /X-Wing/ })).toBeInTheDocument();
  });
});
