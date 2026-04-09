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

The `examples/` directory contains `.trellis` files ported from real-world usage in [Filegraph](https://github.com/trentbrew/filegraph-desktop), a local-first semantic workspace.

| File                                                        | Description                    | Spec version |
| ----------------------------------------------------------- | ------------------------------ | :----------: |
| [`hello-world.trellis`](./examples/hello-world.trellis)     | Minimal valid file             |     v1.0     |
| [`people.trellis`](./examples/people.trellis)               | People and organizations       |     v1.0     |
| [`project-graph.trellis`](./examples/project-graph.trellis) | Full project domain with links |     v1.0     |
| [`block-syntax.trellis`](./examples/block-syntax.trellis)   | Same data using block syntax   |     v1.1     |

## How to read a `.trellis` file

No tools needed. The rules fit in working memory:

- **`[entity attr value]`** — a fact. "This entity has this attribute with this value."
- **`(entity rel entity)`** — a link. "This entity is related to that entity."
- **`// text`** — a comment.
- **`@namespace`** — declares a namespace prefix for the file.

Entity IDs are human-readable: `person:sarah`, `proj:website:001`, `org:acme`. The ID _is_ the description.

## Relationship to other projects

- **[Filegraph](https://github.com/trentbrew/filegraph-desktop)** — Desktop app that uses JSON-LD `.data` files with the same entity ID conventions. Filegraph's demo data was the empirical source for this spec.
- **[trellis-client](https://github.com/trentbrew/trellis-client)** — TypeScript runtime with an EAV kernel and EQL-S query parser. The query language uses the same `[]` and `()` syntax as `.trellis` files — the format and the query language share a grammar.
- **[trellis-package](https://github.com/trentbrew/trellis-package)** — The broader Trellis ecosystem (VCS, agent runtime, causal stream).

The format is independent of all of these. You can read and write `.trellis` files without installing anything.

## License

MIT
