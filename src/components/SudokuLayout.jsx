import BackLink from './ui/BackLink.jsx';

// Lessons and puzzles share one frame, so the board sits in the same place on both. The panel has a
// minimum height to keep the page still when its contents change.
export default function SudokuLayout({ back, title, aside, board, panel }) {
  return (
    <div className="pb-14">
      <BackLink to={back.to} label={back.label} />
      <div className="mx-auto max-w-6xl px-4 pt-2">
        <div className="flex min-h-[3.5rem] items-center justify-between gap-4 border-b border-foreground">
          <h1 className="font-display text-2xl font-extrabold uppercase leading-none tracking-tight sm:text-3xl">{title}</h1>
          <div className="flex shrink-0 items-center gap-4">{aside}</div>
        </div>
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,36rem)_minmax(0,24rem)] lg:gap-12">
          <div className="relative mx-auto w-full max-w-[36rem]">{board}</div>
          <div className="mx-auto min-h-[22rem] w-full max-w-[36rem] lg:min-h-[36rem]">{panel}</div>
        </div>
      </div>
    </div>
  );
}
