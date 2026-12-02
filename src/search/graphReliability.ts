import { languageForPath } from "../chunker/languages.js";

/**
 * Languages for which src/symbols/graph.ts's tree-sitter tier produces a
 * verified, whole-file *global* (cross-file) name-based refs/calls xref —
 * see graph.ts's `FULL_TREE_LANGS` and its module doc. Since W22-01 that is
 * every grammar with an adapter: TS/TSX/JS and Python (W3-04), the 8 that
 * took only calls from the tree before (go, rust, java, c_sharp, ruby, php,
 * c, cpp), and Kotlin and Swift (graph-langs.test.ts checks each). Every
 * other extension falls through to the regex tier, whose refs are
 * SAME-FILE-ONLY: a def in file A used only from file B will show zero
 * refs/callers there even though it's live.
 *
 * `extractGraph()`'s per-file `method` tag ("tree-sitter" | "regex") is
 * never persisted to the schema — the defs/refs/calls tables carry no tier
 * column (see db.ts SCHEMA) — so this constant is the only place that
 * distinction survives past indexing. A file of one of these languages that
 * failed to parse is still rated reliable here; parse failures are rare and
 * the regex tier still records its same-file refs.
 */
const RELIABLE_CROSS_FILE_LANGS = new Set([
  "typescript",
  "tsx",
  "javascript",
  "python",
  "go",
  "rust",
  "java",
  "c_sharp",
  "ruby",
  "php",
  "c",
  "cpp",
  "kotlin",
  "swift",
]);

/**
 * True when `filePath`'s language has a verified cross-file refs/calls
 * xref. False (low confidence) for every grammarless language — an empty queryCallers()/queryRefs() result for a
 * symbol defined in such a file is evidence of "no same-file usage", NOT
 * evidence the symbol is unused/dead across the repo.
 *
 * Note this rates only the *def's own* file. A caller edge recorded from a
 * regex-tier caller file is itself only a same-file-derived edge, so "N
 * callers, all themselves in reliable-language files" is stronger evidence
 * than a raw count — this function returns a single top-level confidence
 * flag for the def's file, not a per-edge filter over the caller list.
 */
export function isCrossFileGraphReliable(filePath: string): boolean {
  const lang = languageForPath(filePath);
  return !!lang && RELIABLE_CROSS_FILE_LANGS.has(lang);
}
