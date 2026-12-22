import { Link, NavLink } from 'react-router-dom';
import clsx from 'clsx';

const NAV_ITEMS = [
  { to: '/arena/online', label: 'Salon' },
  { to: '/coach', label: 'Live Coach' },
  { to: '/arena/free', label: 'Solo' },
  { to: '/lessons', label: 'Lessons' },
  { to: '/sudoku', label: 'Sudoku' },
];

export default function AppHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-13 max-w-6xl items-center gap-4 px-4 py-2.5">
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-base font-extrabold uppercase tracking-tight text-foreground sm:text-lg"
        >
          <span className="text-lg" aria-hidden>
            ♞
          </span>
          <span className="sr-only sm:not-sr-only">Chess Academy</span>
        </Link>
        <nav className="ml-auto flex items-center gap-2.5 min-[360px]:gap-4 sm:gap-6" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                clsx(
                  'whitespace-nowrap border-b-2 py-1 font-mono text-[0.68rem] font-bold uppercase tracking-wider transition-colors sm:text-xs',
                  isActive
                    ? 'border-foreground text-foreground'
                    : 'border-transparent text-gray-400 hover:text-foreground',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
