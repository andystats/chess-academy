import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChessSalonRoom from './ChessSalonRoom.jsx';

afterEach(cleanup);

function renderSalon(props = {}) {
  return render(
    <MemoryRouter>
      <ChessSalonRoom {...props} />
    </MemoryRouter>,
  );
}

describe('ChessSalonRoom', () => {
  it('renders the Coach / AI Robot / Human room key and steers solo visitors to Coach or Robot when empty', () => {
    renderSalon({ games: [] });

    // Room key entries use the exact same hand-drawn character & chair glyphs as the tables
    const keyRegion = screen.getByLabelText(/Room key for players available in the salon/i);
    expect(keyRegion.textContent).toContain('Coach (AI + Book)');
    expect(keyRegion.textContent).toContain('AI Robot');
    expect(keyRegion.textContent).toContain('Human');
    expect(screen.getByText('01 / AI + BOOK')).toBeInTheDocument();
    const pathSignature = (el) =>
      [...el.querySelectorAll('path')].map((p) => p.getAttribute('d')).join('|');
    expect(pathSignature(keyRegion.querySelector('[data-salon-glyph="coach"]'))).toBe(
      pathSignature(document.querySelectorAll('[data-salon-glyph="coach"]')[1]),
    );
    expect(pathSignature(keyRegion.querySelector('[data-salon-glyph="robot"]'))).toBe(
      pathSignature(document.querySelectorAll('[data-salon-glyph="robot"]')[1]),
    );
    expect(keyRegion.querySelector('[data-salon-chair="open"]')).toBeTruthy();

    // Every table renders an 8x8 overhead chessboard with pieces centered inside squares (never on 7px intersections)
    const boards = document.querySelectorAll('[data-salon-chessboard="8x8"]');
    expect(boards.length).toBeGreaterThanOrEqual(3);
    const pieceCircles = [...boards[0].querySelectorAll('circle')].filter(
      (c) => Number(c.getAttribute('r')) >= 1.5,
    );
    expect(pieceCircles.length).toBe(32);
    for (const circle of pieceCircles) {
      expect(Number(circle.getAttribute('cx')) % 7).toBe(3.5);
      expect(Number(circle.getAttribute('cy')) % 7).toBe(3.5);
    }

    // Solo visitor guidance banner
    expect(
      screen.getByText(/Arrived solo\? Two tables are already waiting for you\./i),
    ).toBeInTheDocument();

    // Always-available Coach & AI Robot tables
    expect(screen.getByRole('link', { name: /Sit with Coach/i })).toHaveAttribute('href', '/coach');
    expect(screen.getByRole('link', { name: /Play the Robot/i })).toHaveAttribute(
      'href',
      '/arena/free',
    );
  });

  it('supports joining or watching open tables, invite-only opt-out tables, and watching ongoing games', () => {
    const onJoin = vi.fn();
    const games = [
      {
        id: 'open_1',
        variant: 'standard',
        host_id: 'h1',
        host: { username: 'Nimzo' },
        host_color: 'white',
        status: 'waiting',
        noPublicJoin: false,
        seq: 1,
      },
      {
        id: 'invite_2',
        variant: 'duck',
        host_id: 'h2',
        host: { username: 'Lasker' },
        host_color: 'black',
        status: 'waiting',
        noPublicJoin: true,
        seq: 1,
      },
      {
        id: 'live_3',
        variant: 'duck-decay',
        host_id: 'h3',
        host: { username: 'Tal' },
        joiner_id: 'j3',
        joiner: { username: 'Botvinnik' },
        host_color: 'white',
        status: 'active',
        noPublicJoin: false,
        seq: 8,
      },
    ];

    renderSalon({ games, currentUserId: 'visitor_99', onJoin });

    // Open waiting table offers both Sit & Play and Watch
    const sitButton = screen.getByRole('button', { name: /Sit and play against Nimzo/i });
    fireEvent.click(sitButton);
    expect(onJoin).toHaveBeenCalledWith(games[0]);

    const watchOpenLink = screen.getByRole('link', { name: /Watch Nimzo's open table/i });
    expect(watchOpenLink).toHaveAttribute('href', '/play/open_1?v=standard&host=w&watch=1');

    // Invite-only table hides Sit & Play and offers Watch Table
    expect(screen.queryByRole('button', { name: /Sit and play against Lasker/i })).toBeNull();
    expect(screen.getByRole('link', { name: /Watch Lasker's Duck Chess table/i })).toHaveAttribute(
      'href',
      '/play/invite_2?v=duck&host=b&watch=1',
    );

    // Ongoing match displays both players, live move count, and Watch Live Match link
    expect(screen.getByText('Tal')).toBeInTheDocument();
    expect(screen.getByText('Botvinnik')).toBeInTheDocument();
    expect(screen.getByText(/Live · Move 4/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Watch Tal's Duck Decay table/i })).toHaveAttribute(
      'href',
      '/play/live_3?v=duck-decay&host=w&watch=1',
    );
  });
});
