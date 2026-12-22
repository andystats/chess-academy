# Chess Academy

An open-source chess study and play room built around a **real-time Stockfish + AI Coach**. Play against the computer or control both sides on an interactive board while the coach reviews positions in real time—flagging opponent threats to neutralize, explaining what you should be thinking about, showing optimal candidate moves and *why* they work, and grading the moves you play.

> **Working title.** "Chess Academy" is a placeholder name — rename freely in `package.json`,
> `index.html`, and `tailwind.config.js`.

## What's inside

- **Live Engine & AI Coach (`/coach`)** — a calm, board-centric study room where you can play against Stockfish (adjustable strength, Levels 1–20) or switch to **Both Sides (Sandbox)** to explore openings, middlegames, or endgames. Built around a permanent central chessboard and a fixed-geometry 4-tab coaching panel that never jitters or resizes:
  - **Main Idea Tab:** live **Position Evaluation Bar** (numerical score, tug-of-war balance meter, and plain-English assessment from your perspective), null-move threat detection, loose-piece and tactical target cues on *what to look for in the current move*, king-safety/castling prompts, and classical strategy notes.
  - **Step-by-Step "Review First → Opponent Move" Pacing:** when playing vs. Stockfish, the game pauses after you make your move so Stockfish can grade and explain *your* move at Depth 15+ before the AI replies. Review your move assessment and updated evaluation, click **Take back** if you want to try a stronger idea, or click **Opponent Move** (or press `Space`) when you are ready for Stockfish to go—or toggle **Auto AI** anytime for continuous play.
  - **Key Best Moves Tab:** Stockfish `MultiPV=3` lines translated into concrete natural-language explanations (e.g., *"Castling (`O-O`) neutralizes the current threat on f7 while tucking the king to safety"*), with interactive board arrows and variation preview.
  - **State of the Board Tab:** evaluation strip, opening/phase badge, classical Stockfish evaluation breakdown (`Material`, `Pieces`, `Mobility`, `King Safety`, `Threats`, `Pawns`, `Passed`, `Space` — showing Middlegame `MG` and Endgame `EG` tapered scores), hanging/undefended piece radars, one-click **Copy FEN**, and move history.
  - **Ask Coach Tab:** conversational Q&A grounded in Stockfish’s live Depth 15+ calculation, exact piece-square maps, takeback memory (remembering moves you just undid and why they failed), real-time simulation of hypothetical candidate moves (*"What if I play..."*), multi-turn conversation memory, and classical chess literature (*My System*, *Chess Fundamentals*, opening theory, tactical motifs, and endgame technique).
  - **Guided Play (No Spoilers) vs. Live Coach:** defaults to **Guided Play** against the AI so you get live position evaluation and cues on what to look for without spoiling the exact move until you ask (or toggle **Live Coach** for always-on candidate arrows).
  - **Player-Centered Move Assessment Banner:** grades *your* moves (`Optimal Move`, `Playable Choice`, `Inaccuracy`, `Mistake`, `Blunder — Tactical Alert`) directly under the board—never lecturing about the AI's moves—and summarizes what the AI's reply changes or threatens on your board.
- **Pluggable AI & Strategy Companion** — runs out-of-the-box with a deterministic synthesizer, or connects to **Vercel Serverless Function (`/api/coach-chat` with Anthropic Claude + per-IP Upstash Redis rate limiting)**, **Local Ollama** (100% offline/free), or local dev BYOK (**Anthropic Claude**, **OpenAI**, **Google Gemini**).
- **Practice Arena, 13 Guided Lessons & Scenarios (`/`)** — hands-on interactive lessons covering *Thinking Habits* (*Checks, Captures, Threats*, *Optimize Your Worst Piece*, *Polgar Tactics*) and *Classical Strategy* (*Prophylaxis*, *The Center*, *Pins*, *Open Files*, *Blockade*, and more), focused tactical/strategic practice positions, and unassisted Stockfish free play (`/arena/free`).
- **Online Chess Salon (`/arena/online`)** — an illustrated multiplayer room supporting Standard Chess, **Duck Chess**, and **Duck Chess Decay**, live spectating of open and ongoing tables, privacy opt-outs (invite-only seats or hidden tables), and always-ready Coach and Stockfish Robot tables for solo visitors.
- **Sudoku Sidecar (`/sudoku`)** — 240 puzzles in four levels (Easy, Medium, Hard, Expert) and a ten-tactic course, from *Last cell* to *X-Wing*, *XY-Wing*, *Chain*, and *What if*. The coach needs no LLM: every tactic is coded in [`src/sudoku/tactics.js`](./src/sudoku/tactics.js), so picking one walks you through it on your own board. Play includes candidate mode, auto candidates, conflict markers, check, reveal, undo, a pausable timer, and saved progress. `npm run build-sudoku` regenerates the library, graded by the same solver.
- **Player’s Welcome Kit & Field Guide (`docs/chess-academy-welcome-kit.tex`)** — a 6-page `6in × 9in` LaTeX game manual covering all modes, training regimens, and technical specifications.

---

## Engine Ratings, Coach Strength & Technical Capabilities

In `/coach`, two dedicated **Stockfish 10 WASM** Web Workers run in parallel:
1. **The Opponent Worker (`src/engine/levels.js`):** Calibrated across 5 human-feeling tiers using both Stockfish `Skill Level (0–20)` and an explicit search-depth ceiling (`1–11` plies).
2. **The Coach Worker (`useStockfishAnalysis` in `src/routes/CoachPage.jsx`):** Runs a completely unhandicapped Stockfish search (`Skill Level 20`, `MultiPV=3`) at **Depth 15+** (`Math.max(presetDepth, opponentDepth + 4, 15)`). Because the Coach always calculates at least **4 half-moves (plies) deeper** than the opponent engine, following the Coach’s `#1` optimal recommendations will reliably out-calculate and beat every opponent tier—including **Master (2200+)**.

| Tier / Role | Approx. Rating | Stockfish Skill | Search Depth | Move Time | Tactical & Positional Profile |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Learner** | `~600 Elo` | `0–2` | `1–2 plies` | `180–290 ms` | Beginner pace; leaves 1-move tactics open. |
| **Casual** *(Default)* | `~1000 Elo` | `3–6` | `2–4 plies` | `345–510 ms` | Casual player; spots basic checks and captures. |
| **Club** | `~1400 Elo` | `7–11` | `4–6 plies` | `565–785 ms` | Club regular; punishes undefended pieces. |
| **Expert** | `~1800 Elo` | `12–16` | `7–9 plies` | `840–1060 ms` | Tournament player; calculates 3–4 move tactics. |
| **Master** | `2200–2300+ Elo` | `17–20` | `9–11 plies` | `1115–1280 ms` | Capped at Depth 11 for realistic Master play. |
| **AI Coach (`#1–#3`)** | **`~2800+ Elo` (Super-GM)** | **`Max (20)`** | **`15+ plies`** | **Continuous** | **Unthrottled Best-Stockfish (`MultiPV=3`); always ≥ 4 plies deeper than Opponent.** |

### Core Coaching & Analysis Stack
- **Static Exchange Evaluation (SEE) Threat Radar (`src/coach/positionAnalyzer.js`):** Simulates passing the turn (*null-move search*) and evaluates the full legal recapture sequence (`staticExchangeGain` / `seeRecaptureGain`) on every target square. Filters out "nonsense checks" (where the checking piece can simply be captured or harmlessly blocked) so red arrows and threat alerts only flag genuine material-winning captures, checkmates, royal forks, or king-displacing checks.
- **8-Factor Tapered Evaluation X-Ray (`MG` vs. `EG`):** Exposes Stockfish 10’s classical evaluation breakdown across *Material, Piece Imbalance, Pawns, Mobility, King Safety, Threats, Passed Pawns,* and *Space*, displaying both **Middlegame (`MG`)** and **Endgame (`EG`)** scores blended by game phase.
- **Takeback Memory & Hypothetical Move Simulator:**
  - **Takeback Context (`lastTakenBackReview`):** Undoing a move records the undone move and the engine’s refutation so asking *"Why did I have to take back my last move?"* gets a concrete answer.
  - **Hypothetical Simulator (`analyzeHypotheticalMoves`):** Parses candidate moves from natural-language questions (*"What if I play Bc4?"*, *"Why not Nxd5?"*), plays them on a cloned `chess.js` instance, and checks SEE-verified opponent replies before sending the brief to Claude.
- **Cloud Claude Proxy (`api/coach-chat.js`):** Proxies structured board briefs (including an explicit piece-to-square coordinate map and 3-turn Q&A memory) to **Anthropic Claude** (`claude-sonnet-5-5` with automatic fallback to `claude-sonnet-4-6` / `claude-haiku-4-5`, plus 30 req/hr per-IP rate limiting via Upstash Redis).

---

## Quick start (Clone & Run Your Own Copy)

Anyone can clone this repository and have a complete local Chess Academy running in under 60 seconds—the Stockfish 10 WASM engine and deterministic strategy coach work out-of-the-box with zero API keys required:

```bash
git clone https://github.com/andystats/chess-academy.git
cd chess-academy
npm install
npm run dev                # start the dev server (http://localhost:5173)
```

Additional developer scripts:

```bash
npm test                   # run the unit/integration tests
npm run lint               # run ESLint (zero warnings)
npm run validate-content   # verify all authored FENs and moves are legal
npm run build              # production build
```

Requires Node 18+ (developed on Node 22). Live production is hosted on **Vercel** at **<https://chess-academy-red.vercel.app/>** (running the static Vite frontend, `/api/coach-chat` Cloud Coach proxy, and `/api/online` Upstash Redis multiplayer all in one place).

---

## Deploying All-In-One on Vercel

1. **Import the repository in Vercel** (Vite preset is detected automatically via [`vercel.json`](./vercel.json), with immutable caching for Stockfish WASM and clean root SPA URLs).
2. **Enable Cloud AI Coach (`/api/coach-chat`):**
   In **Vercel → Project Settings → Environment Variables**, add `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY` / `GEMINI_API_KEY`). Visitors on your Vercel URL will automatically use `/api/coach-chat` with your key kept safely on the server and rate-limited via Upstash Redis.
3. **Enable Online Chess Salon & Multiplayer (`/api/online`):**
   In **Vercel → Storage → Marketplace**, add a free **Upstash Redis** database and connect it to the project (Vercel automatically injects `UPSTASH_REDIS_REST_URL`/`TOKEN` or `KV_REST_API_URL`/`TOKEN`). Redeploy once, and server-authoritative Standard, Duck, and Duck Decay online games, live spectating, and the Chess Salon lobby are live.

---

## Setting Up the AI Coach Companion

The coach’s real-time position scan, threat detector, and move explanations work **immediately with zero setup** using the bundled Stockfish WASM worker and built-in strategy synthesizer.

To enable free-form conversational LLM coaching in the **Ask Coach** tab, you can use **Vercel `/api/coach-chat` (for public online hosting)**, **Local Ollama (offline & free)**, or **Bring-Your-Own-Key (local dev only)**.

### Option 1: Free Offline LLM with Ollama (Recommended for Local Use)

[Ollama](https://ollama.com/) runs open-weights models like `llama3.2` locally on your machine with no API keys or usage costs.

1. **Install Ollama:**
   - **macOS (Direct Download — no Xcode required):**
     ```bash
     curl -fL https://ollama.com/download/Ollama-darwin.zip -o /tmp/Ollama-darwin.zip
     unzip -q -o /tmp/Ollama-darwin.zip -d /Applications
     ln -sf /Applications/Ollama.app/Contents/Resources/ollama /opt/homebrew/bin/ollama
     ```
     *(Or install via Homebrew with `brew install ollama`, or download from <https://ollama.com/download>.)*
   - **Linux:**
     ```bash
     curl -fsSL https://ollama.com/install.sh | sh
     ```
   - **Windows:** Download the installer from <https://ollama.com/download>.

2. **Allow Browser Access (CORS) & Start Ollama:**
   Because the web app runs in your browser (e.g. `http://localhost:5173`), start Ollama with `OLLAMA_ORIGINS="*"` so the browser is allowed to call `http://localhost:11434`:
   ```bash
   # On macOS, persist for the GUI app too:
   launchctl setenv OLLAMA_ORIGINS "*"

   # Start the server and pull the default lightweight model (~2 GB):
   OLLAMA_ORIGINS="*" ollama serve &
   ollama pull llama3.2
   ```

3. **Select Ollama in the Coach UI:**
   - Open `http://localhost:5173/coach` (or the live hosted site), select the **Ask Coach** tab, click the **⚙ Provider** button in the top-right corner of the card, and select **Local Ollama (`http://localhost:11434`)**.
   - *Online Note:* Visitors on the hosted site can also select **Local Ollama** to connect their browser directly to Ollama running on their own machine (`http://localhost:11434`) as long as `OLLAMA_ORIGINS="*"` is set.

---

### Option 2: Bring-Your-Own-Key (Local Dev Only)

When running locally on `localhost` (`npm run dev`), you can test direct browser calls without deploying a serverless function:
- Open **Companion Model Settings** in the **Ask Coach** tab and choose **Anthropic Claude**, **OpenAI**, or **Google Gemini**, then paste your API key (saved only in your browser’s `localStorage`; hidden automatically on public hosts), **or**
- Add `VITE_ANTHROPIC_API_KEY`, `VITE_OPENAI_API_KEY`, or `VITE_GEMINI_API_KEY` to your local `.env.local` file (which is git-ignored).

---

## Online Chess Salon & Multiplayer

The app is live at **<https://chess-academy-red.vercel.app/>** (legacy `<https://andystats.github.io/chess-academy/>` links redirect automatically). Visitors can join open tables, watch open or ongoing matches live, or play the Coach / Stockfish Robot solo — no accounts, no install.

1. Open the site → **Chess Salon (`/arena/online`)**.
2. Pick a table in the salon to **Sit & Play** or **Watch**, or configure your own rules on the right (**Standard**, **Duck Chess**, or **Duck Chess Decay**) and click **Open Table**.
3. Optional privacy opt-outs let you lock the opponent seat to your **Invite Link** (`?invite=...`) or hide the table from salon spectators completely.

> Server-authoritative multiplayer runs on Vercel Serverless Functions ([`api/online.js`](./api/online.js)) backed by [Upstash Redis](https://upstash.com/) (see [`.env.example`](./.env.example)). Without Redis credentials, lessons, the Live Coach, and Stockfish Free Play still work out of the box.

## Tech

React 18 · Vite · Tailwind · [chess.js](https://github.com/jhlywa/chess.js) (rules) ·
[react-chessboard](https://github.com/Clariity/react-chessboard) (board) · Stockfish 10 WASM · Vitest.

## Licensing

- **Code** — [MIT](./LICENSE).
- **Content** (`src/content/`) — [CC-BY-SA-4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Third-party components** (e.g. Stockfish, GPL-3.0) keep their own licenses — see
  [THIRD_PARTY.md](./THIRD_PARTY.md).

## Contributing

Lessons, glossary terms, bug fixes, and code are all welcome. Start with
[CONTRIBUTING.md](./CONTRIBUTING.md) and our [Code of Conduct](./CODE_OF_CONDUCT.md).
