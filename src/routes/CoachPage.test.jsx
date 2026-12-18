import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CoachPage from './CoachPage.jsx';

const analysisControls = vi.hoisted(() => ({
  state: null,
}));

const stockfishMocks = vi.hoisted(() => {
  const deferreds = [];
  return {
    deferreds,
    requestMove: vi.fn(() => new Promise((resolve) => deferreds.push({ resolve }))),
  };
});

vi.mock('../components/BoardPanel.jsx', () => ({
  default: ({ fen, arrows, onPieceDrop }) => (
    <div data-testid="coach-board" data-fen={fen} data-arrows={JSON.stringify(arrows)}>
      <button type="button" onClick={() => onPieceDrop?.('e2', 'e4')}>
        Mock Play e4
      </button>
    </div>
  ),
}));

vi.mock('../engine/useStockfish.js', () => ({
  useStockfish: () => ({
    ready: true,
    error: null,
    requestMove: stockfishMocks.requestMove,
    setStrength: vi.fn(),
    interrupt: vi.fn(),
  }),
}));

vi.mock('../engine/useStockfishAnalysis.js', () => ({
  useStockfishAnalysis: () => analysisControls.state,
}));

function readyAnalysis(fen) {
  return {
    fen,
    status: 'complete',
    learnerSide: 'black',
    depthSnapshots: [
      {
        depth: 11,
        lines: [
          {
            rank: 1,
            score: 20,
            bound: 'exact',
            uciMoves: ['a8b8', 'b3c2', 'c5b6'],
            sanMoves: ['Rb8', 'Qc2', 'Bb6'],
          },
          {
            rank: 2,
            score: -5,
            bound: 'exact',
            uciMoves: ['e8g8', 'b3b7'],
            sanMoves: ['O-O', 'Qxb7'],
          },
        ],
      },
    ],
    staticEvaluation: null,
    bestMove: 'a8b8',
    error: null,
    cached: false,
    cancel: vi.fn(),
    retry: vi.fn(),
  };
}

describe('CoachPage', () => {
  const b7Fen = 'r2qk2r/pppp1ppp/2n1bn2/2b1p3/4P3/1Q2B3/PPPP1PPP/RN2KBNR b KQkq - 3 5';

  beforeEach(() => {
    analysisControls.state = readyAnalysis(b7Fen);
    stockfishMocks.requestMove.mockClear();
    stockfishMocks.deferreds.length = 0;
  });

  afterEach(cleanup);

  it('renders the central board alongside theme tabs for Main Idea, Key Best Moves, State of the Board, and Ask Coach', () => {
    render(
      <MemoryRouter initialEntries={[`/coach?fen=${encodeURIComponent(b7Fen)}&orientation=black&side=both`]}>
        <CoachPage />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('coach-board')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /What to Think About Now/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Play Rb8/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/neutralizes the current threat on b7/i).length).toBeGreaterThan(0);

    // Switch to Key Best Moves tab
    fireEvent.click(screen.getByRole('tab', { name: /Key Best Moves/i }));
    expect(screen.getByRole('heading', { name: /Optimal Moves & Why/i })).toBeInTheDocument();

    // Switch to State of the Board tab
    fireEvent.click(screen.getByRole('tab', { name: /State of the Board/i }));
    expect(screen.getByRole('heading', { name: /State of the Board/i })).toBeInTheDocument();
  });

  it('allows switching to Guided Play mode to hide optimal move spoilers until requested', () => {
    render(
      <MemoryRouter initialEntries={[`/coach?fen=${encodeURIComponent(b7Fen)}&orientation=black&side=both`]}>
        <CoachPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Guided Play \(No Spoilers\)/i }));
    expect(screen.queryByText(/neutralizes the current threat on b7/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reveal Optimal Move & Why/i }));
    expect(screen.getAllByText(/neutralizes the current threat on b7/i).length).toBeGreaterThan(0);
  });

  it('supports playing both sides or playing against the engine', () => {
    render(
      <MemoryRouter initialEntries={['/coach']}>
        <CoachPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Both Sides/i }));
    expect(screen.getByText(/Sandbox: White to move/i)).toBeInTheDocument();
  });

  it('pauses after the player moves in Vs AI mode to show move assessment, then plays AI move on Opponent Move click', async () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    analysisControls.state = {
      ...readyAnalysis(startFen),
      learnerSide: 'white',
      depthSnapshots: [
        {
          depth: 15,
          lines: [
            {
              rank: 1,
              score: 25,
              bound: 'exact',
              uciMoves: ['e2e4', 'e7e5'],
              sanMoves: ['e4', 'e5'],
            },
          ],
        },
      ],
    };

    render(
      <MemoryRouter initialEntries={['/coach']}>
        <CoachPage />
      </MemoryRouter>,
    );

    // Pre-move: displays Position Evaluation and What to Think About without spoiling the move by default
    expect(screen.getByLabelText(/Current position evaluation/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Balanced position/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Play e4$/i })).not.toBeInTheDocument();

    // Player plays 1. e4
    fireEvent.click(screen.getByRole('button', { name: 'Mock Play e4' }));

    // AI has NOT moved yet — player sees their move assessment and the Opponent Move button
    expect(stockfishMocks.requestMove).not.toHaveBeenCalled();
    expect(screen.getAllByText(/Your move e4/i).length).toBeGreaterThan(0);
    const opponentMoveButtons = screen.getAllByRole('button', { name: /Opponent Move/i });
    expect(opponentMoveButtons.length).toBeGreaterThan(0);

    // Player clicks Opponent Move -> AI calculates and plays 1...e5
    fireEvent.click(opponentMoveButtons[0]);
    expect(stockfishMocks.requestMove).toHaveBeenCalledTimes(1);

    await act(async () => {
      stockfishMocks.deferreds[0].resolve('e7e5');
    });

    // After AI replies, the banner keeps the player's last move grade and notes AI's reply without grading the AI
    expect(screen.getByText(/Your last move: e4/i)).toBeInTheDocument();
    expect(screen.getByText(/AI replied e5/i)).toBeInTheDocument();
  });
});
