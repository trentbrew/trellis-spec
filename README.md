# Trellis Data Format

**A plain-text data format for describing what's true about a domain — not just what exists.**

Trellis (`.trellis`) is a human-readable, human-writable file format for representing entities, attributes, and relationships as flat triples. It combines the simplicity of CSV with the expressiveness of a graph database. No tools required to read it. No runtime required to write it.

## Why a format spec?

Trellis started as a response to the pain of moving data between systems — CSV columns that don't match, JSON that's one bracket away from breaking, formulas that get nuked on export. The insight was that most data interchange problems come from formats that describe _structure_ (rows, keys, nesting) rather than _meaning_ (entities, attributes, relationships).

A `.trellis` file describes meaning directly:

```trellis
[person:sarah  "name"  "Sarah Chen"]
[person:sarah  "role"  "Project Manager"]
(person:sarah  "worksFor"  org:acme)
```

That's a complete, valid file. Three statements. Two facts and a link. No ceremony.

This spec exists separately from any runtime, framework, or application built on Trellis. The format is the foundation — everything else is built on top.

## Specs

- **[SPEC-v1.0.md](./SPEC-v1.0.md)** — The core grammar. Flat triples, links, namespaces, comments. Everything you need to read and write `.trellis` files by hand.
- **[SPEC-v1.1.md](./SPEC-v1.1.md)** — Block syntax sugar. Grouped attributes under an entity header. Compiles to v1.0 flat triples.

## Examples

The `examples/` directory contains specimen files covering every corner of the format: primitives, identity patterns, link topologies, schema definitions, unicode, versioning diffs, and a 10k-fact stress test.

| File                                                    | Covers                                                                                   | Spec |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- | :--: |
| [`hello.trellis`](./examples/hello.trellis)             | Minimal valid file                                                                       | v1.0 |
| [`contacts.trellis`](./examples/contacts.trellis)       | All value types, ID forms, link patterns (1:1, 1:N, M:N), inline comments, null, @schema | v1.1 |
| [`tasks.trellis`](./examples/tasks.trellis)             | Project → milestone → task hierarchy, events, @import                                    | v1.1 |
| [`agent-trace.trellis`](./examples/agent-trace.trellis) | AI agent decisions, memory fragments, alternatives considered                            | v1.1 |
| [`schema.trellis`](./examples/schema.trellis)           | Type definitions, property constraints, link definitions                                 | v1.1 |
| [`v1-before.trellis`](./examples/v1-before.trellis)     | Diff pair — the "before" state                                                           | v1.0 |
| [`v1-after.trellis`](./examples/v1-after.trellis)       | Diff pair — add/change/remove facts                                                      | v1.0 |
| [`unicode.trellis`](./examples/unicode.trellis)         | CJK, Arabic, Hebrew, Cyrillic, emoji, escape sequences                                   | v1.1 |
| [`bench.trellis`](./examples/bench.trellis)             | 10,000 facts + 2,000 links for parser stress testing                                     | v1.0 |

## How to read a `.trellis` file

No tools needed. The rules fit in working memory:

- **`[entity attr value]`** — a fact. "This entity has this attribute with this value."
- **`(entity rel entity)`** — a link. "This entity is related to that entity."
- **`// text`** — a comment (full-line or inline after a statement).
- **`@namespace`** — declares a namespace prefix.
- **`@schema`** — references a schema definition.
- **`@import`** — includes another `.trellis` file by reference.
- **`null`** — explicitly absent value.

Entity IDs are human-readable: `person:sarah`, `proj:website:001`, `org:acme`. The ID _is_ the description.

## Relationship to other projects

- **[Filegraph](https://github.com/trentbrew/filegraph-desktop)** — Desktop app that uses JSON-LD `.data` files with the same entity ID conventions. Filegraph's demo data was the empirical source for this spec.
- **[trellis-client](https://github.com/trentbrew/trellis-client)** — TypeScript runtime with an EAV kernel and EQL-S query parser. The query language uses the same `[]` and `()` syntax as `.trellis` files — the format and the query language share a grammar.
- **[trellis-package](https://github.com/trentbrew/trellis-package)** — The broader Trellis ecosystem (VCS, agent runtime, causal stream).

The format is independent of all of these. You can read and write `.trellis` files without installing anything.

## License

MIT
