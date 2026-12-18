import { Github } from 'lucide-react';

export default function ArenaRoadmapFlipCard() {
  return (
    <footer className="border-t-3 border-foreground bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-mono text-xs uppercase tracking-wider text-gray-500">
          Open-source chess room · MIT / CC-BY-SA · Stockfish WASM + Claude + Upstash
        </p>
        <a
          href="https://github.com/andystats/chess-academy"
          className="inline-flex items-center gap-1.5 self-start border-2 border-foreground bg-white px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-foreground transition-colors hover:bg-foreground hover:text-white sm:self-auto"
          target="_blank"
          rel="noreferrer"
        >
          <Github size={14} aria-hidden="true" /> GitHub
        </a>
      </div>
    </footer>
  );
}
