import { useEffect, useRef } from 'react';
import { colOf, rowOf } from './grid.js';

const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/**
 * Keyboard play, matching the usual online Sudoku keys: arrows move, 1-9 enter, Shift plus a
 * number (or Space, to switch modes) for pencil marks, Backspace erases, Cmd/Ctrl+Z undoes.
 */
export function useBoardKeys({ enabled = true, selected, onSelect, onDigit, onErase, onToggleMode, onUndo }) {
  const handler = useRef(null);
  handler.current = (event) => {
    if (!enabled || event.altKey || event.target.closest?.('input, textarea, select, [role="menu"]')) return;
    if (event.metaKey || event.ctrlKey) {
      if (event.key.toLowerCase() !== 'z' || event.shiftKey || !onUndo) return;
      event.preventDefault();
      onUndo();
      return;
    }
    if (ARROWS[event.key]) {
      const [dr, dc] = ARROWS[event.key];
      event.preventDefault();
      onSelect(((rowOf(selected) + dr + 9) % 9) * 9 + ((colOf(selected) + dc + 9) % 9));
      return;
    }
    // event.code, because Shift+3 arrives as "#" (or something else on other layouts).
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
    if (digit) {
      event.preventDefault();
      onDigit(Number(digit), event.shiftKey);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onErase?.();
    } else if (event.key === ' ' && onToggleMode && !event.target.closest?.('a, button:not([role="gridcell"])')) {
      event.preventDefault();
      onToggleMode();
    }
  };

  useEffect(() => {
    const listener = (event) => handler.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
