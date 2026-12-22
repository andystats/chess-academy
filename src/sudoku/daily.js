// The calendar behind the daily puzzles. Puzzle number N on every shelf belongs to day N, counting
// from FIRST_DAY in the player's own time zone, so a new set arrives at their midnight and nothing
// has to run on a server.

const FIRST_DAY = Date.UTC(2026, 9, 24); // 24 October 2026
const DAY_MS = 86400000;

/** Today's puzzle number. After the last day in the library, the calendar starts over. */
export function todayNumber(shelfSize, now = new Date()) {
  const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / DAY_MS);
  return (Math.max(0, day) % shelfSize) + 1;
}

/** How many puzzles on a shelf are out so far. */
export function releasedCount(shelfSize, now = new Date()) {
  const day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / DAY_MS);
  return Math.min(shelfSize, Math.max(0, day) + 1);
}

// Read back in UTC, because FIRST_DAY is a plain calendar date and not a moment in time.
export const formatDay = (number, options) =>
  new Date(FIRST_DAY + (number - 1) * DAY_MS).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
export const shortDate = (number) => formatDay(number, { month: 'short', day: 'numeric' });
