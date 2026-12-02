# Changelog

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning [SemVer](https://semver.org/).

## [Unreleased]

## [0.2.0] — 2026-12-02

- **Kotlin and Swift**: `.kt`, `.kts` and `.swift` parse with the tree-sitter-wasms grammars. The chunker and graph see Kotlin classes, interfaces, objects and functions, and Swift classes, structs, enums, actors, extensions, protocols, `init` and functions.
- **Graph from the tree for all 14 grammars**: refs, calls and imports for go, rust, java, c_sharp, ruby, php, c, cpp, kotlin and swift now come from the tree, not the regex tier, so refs are a cross-file xref there too and `isCrossFileGraphReliable()` is true for all of them. Imports cover Go import specs, Rust `use`, Java and C# imports/usings, Ruby `require`/`require_relative`, PHP `use`/`require`/`include`, C/C++ `#include`, Kotlin and Swift `import`.
- **Call receivers**: `CallRow.receiver` (optional) holds the object or module a member call went through (`api.fetch()` -> `api`, `Helper::make()` -> `Helper`). Unqualified calls leave it unset.
- **Fix**: a C/C++ `struct X` or `class X` with no body (a type use, as in `struct config *c`) is no longer counted as a definition of `X`.

- **`@bpmforge/lodestone/graph` entry**: `extractGraph`, `languageForPath`, `EXT_TO_LANG` and `isCrossFileGraphReliable` with no SQLite, no sqlite-vec and no MCP SDK in their import graph (`graph-entry.test.ts` walks it). For consumers that store the graph themselves, such as RepoPulse's per-scan code index.
- **Packaging**: `files` limits the package to `dist`, `ontology` and the docs (62 kB packed); `better-sqlite3`, `sqlite-vec`, `@modelcontextprotocol/sdk` and `zod` are optional peer dependencies (and dev dependencies here), so a graph-only consumer installs no native addon. The full library and the MCP server still need them installed.

## [0.1.0] — 2026-07-16

Initial extraction from `bpm-code-search-mcp`. Lodestone becomes a standalone CPU-only code index + retrieval engine.

- **Engine**: cAST tree-sitter chunker (12 languages, window fallback), BM25F weighted FTS (symbols/subtokens/body) + identifier subtoken splitter, sqlite-vec vectors (provider-sticky), symbol graph (defs/refs/calls/imports).
- **Retrieval**: `query()` — ontology.expand → BM25F + vector kNN + exact → RRF(k=60) → rank-adjust → 1-hop graph cluster; `evidencePacket()` for the LLM tier.
- **Ontology**: 42 concepts (OWASP web + LLM Top-10, CWE Top-25) + `expand()`.
- **Eval**: golden retrieval harness — Recall@5=0.906, MRR=0.437, with a regression guard.
- 152 tests. MCP server retained (tool names unchanged). CLI + thin `bpm-code-search-mcp` wrapper to follow.
