import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SudokuApp from './SudokuApp.jsx';
import { APP_NAME } from './brand.js';

describe('standalone Sudoku app', () => {
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn(); // jsdom does not implement it
  });
  afterEach(cleanup);

  it('opens on the Sudoku room under its own name, with no way into the chess app', () => {
    render(<MemoryRouter initialEntries={['/']}><SudokuApp /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: APP_NAME })).toBeInTheDocument();
    const paths = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(paths.filter((path) => path.startsWith('/')).every((path) => path.startsWith('/sudoku'))).toBe(true);

    fireEvent.click(screen.getByRole('link', { name: /^Easy\s*Play/ }));
    expect(screen.getByRole('grid', { name: 'Sudoku board' })).toBeInTheDocument();
  });
});
