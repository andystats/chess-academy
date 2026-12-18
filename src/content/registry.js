import { indexGlossaryEntries } from './glossaryLinks.js';

// The content registry: a single source of truth derived from the files under src/content/.
// We eagerly import every content JSON via import.meta.glob (no separately generated manifest to
// keep in sync, and it works identically in dev/build/test). At Stage-1 scale eager loading is
// cheap; when the catalogue grows, the body load can switch to the glob's lazy importers.

const modules = import.meta.glob('./**/*.json', { eager: true });

// Each module's default export is the parsed JSON. Keep only real content envelopes (the JSON
// schema file under schema/ has no `kind`).
const envelopes = Object.values(modules)
  .map((m) => m.default ?? m)
  .filter((e) => e && typeof e === 'object' && e.kind);

const byId = new Map(envelopes.map((e) => [e.id, e]));

/** A content envelope by its stable id, or null. */
export function getContent(id) {
  return byId.get(id) ?? null;
}

/** All envelopes of a given kind. */
export function listByKind(kind) {
  return envelopes.filter((e) => e.kind === kind);
}

const LESSON_PRIORITY = [
  'habits/checks-captures-threats',
  'habits/optimize-worst-piece',
  'habits/polgar-tactics-sampler',
  'classics/prophylaxis',
  'classics/the-center',
  'classics/pin',
  'classics/discovered-checks',
  'classics/open-files',
  'classics/pawn-chain',
  'classics/blockade',
  'classics/overprotection',
  'classics/mobility',
  'classics/exchanging',
];

/** All practice-arena scenarios, in registry order. */
export function listScenarios() {
  return listByKind('scenario');
}

/** All interactive guided lessons, ordered with foundational thinking habits first. */
export function listLessons() {
  return [...listByKind('lesson')].sort((a, b) => {
    const idxA = LESSON_PRIORITY.indexOf(a.id);
    const idxB = LESSON_PRIORITY.indexOf(b.id);
    const rankA = idxA === -1 ? 999 : idxA;
    const rankB = idxB === -1 ? 999 : idxB;
    return rankA - rankB || a.title.localeCompare(b.title);
  });
}

/**
 * A lookup of glossary term/alias -> entry, merged across all glossary files. Lesson prose uses it
 * to turn [[term]] references into small, local definition popovers.
 */
export function getGlossaryIndex() {
  return indexGlossaryEntries(listByKind('glossary').flatMap((env) => env.body?.entries ?? []));
}
