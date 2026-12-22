# Sudoku Balsakhi: app store plan

**Status: paused, 22 December 2026.** The web app already installs from
<https://sudoku-balsakhi.vercel.app>, so nothing is waiting on this. Pick it up if there is interest.

## Where things stand

- The app lives in `apps/sudoku` and shares its pages and logic (`src/sudoku`, `src/routes/Sudoku*`,
  `src/components/Sudoku*`) with Chess Academy. A push to `main` deploys both sites.
- It works offline, needs no server or account, and keeps progress in the browser on each device.
- The name is set in `apps/sudoku/brand.js`. The runner-up was "Sudoku Sakhi" ("Sudoku friend"), which
  avoids sounding like a children's app or a tie to the original Balsakhi program. No app using either
  name turned up in a quick search. That was not a trademark check. Ask a Hindi speaker too.
- Daily puzzles run through 31 December 2027, then start over. To add more, raise `PER_LEVEL` in
  `scripts/build-sudoku-library.mjs` and run `npm run build-sudoku`.

## Is it redundant?

Largely, yes. A scan on 22 December 2026 found 149 Sudoku apps in Apple's US search, 17 of them heavy on
teaching. This comes from store listings and the makers' own sites; none of the apps were tried.

| App | Cost | Overlap |
|---|---|---|
| [Sudoku Royale](https://www.sudoku-royale.com/) (iPhone, Android) | Free, no ads | 88-level course, 13 technique drills, hints that explain, daily puzzle |
| [Crakinoku](https://play.google.com/store/apps/details?id=be.valuya.sudoku) (Android) | Free, no ads or purchases | 17 techniques, hints that prove each step |
| [Hintoku](https://hintoku.app/) (iPhone, Android) | Partly free, one-time unlock | 25 techniques, walkthroughs on your own board, offline |
| [Sudoku without ads](https://play.google.com/store/apps/details?id=com.cronoprice.sudoku) (Android) | Free, optional purchases | 19 techniques, step-by-step hints on your board |

Not checked: [sudoku.coach](https://sudoku.coach/), whose page did not load for the scan.

What is still ours: a short course of ten tactics that together finish any puzzle, all free.

## The plan

1. **Share the web app** with 5 to 10 friends and see whether they come back.
2. **Teach at the player's level.** Notice which tactic someone keeps missing (coach requests, stalls,
   mistakes), then offer that lesson and a puzzle that needs it. This is the idea behind the name, and the
   scan did not turn up a listing that does it. The pieces exist: every puzzle lists the tactics it `needs`,
   and `puzzleNeeding()` in `src/sudoku/library.js` finds one.
3. **Decide on the stores.** Go on if people like it, or just for the fun of having an app out there.

### If we go to the stores

- **Wrap it with Capacitor**, bundling the `dist-sudoku` build rather than loading the website.
- **Add things a website can't do well**, to answer Apple's "just a website" rejection (guideline 4.2):
  daily reminder, vibration, share sheet, and progress in native storage, not only `localStorage`.
- **Hide the install hint** (`apps/sudoku/InstallHint.jsx`) inside the native app.
- **Pitch it as a coach**, not a puzzle collection. "Too similar to existing apps" (4.3) is the bigger risk.
- **Prepare** a privacy policy, screenshots, a 1024px icon, and a support page.
- **Google Play first:** about $25 once. New personal accounts need
  [12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).
  Android Studio is not installed yet.
- **Then Apple:** [$99 a year](https://developer.apple.com/support/enrollment/). Xcode is installed, so the
  simulator can be used before paying.
- **Recheck** fees, rules and the competition first. All of this dates from December 2026.

Creating the store accounts, paying the fees and submitting are for the owner to do.
