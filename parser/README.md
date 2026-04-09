# Trellis Parser — Reference Implementation

A minimal TypeScript parser for the `.trellis` data format. Takes a string, returns facts and links. No dependencies beyond TypeScript itself.

## Usage

```ts
import { parse } from './parser.js'
import { parseV11 } from './parser-v1.1.js'

// v1.0 — flat triples
const result = parse(`
  [person:sarah  "name"  "Sarah Chen"]
  [person:sarah  "role"  "Project Manager"]
  (person:sarah  "worksFor"  org:acme)
`)

result.facts   // [{ e: "person:sarah", a: "name", v: "Sarah Chen" }, ...]
result.links   // [{ e1: "person:sarah", a: "worksFor", e2: "org:acme" }]

// v1.1 — block syntax (desugars to same output)
const result2 = parseV11(`
  [person:sarah]
    name  "Sarah Chen"
    role  "Project Manager"
    (worksFor  org:acme)
`)

// result2.facts and result2.links are identical to result
```

## Architecture

```
parser/
├── types.ts          # Fact, Link, Namespace, ParseResult, Token types
├── tokenizer.ts      # String → Token[] (shared by both parsers)
├── parser.ts         # v1.0: Token[] → { facts, links, namespaces, errors }
├── parser-v1.1.ts    # v1.1: handles block syntax, delegates to v1.0 primitives
└── __tests__/
    ├── tokenizer.test.ts
    ├── parser.test.ts
    └── parser-v1.1.test.ts
```

## Design Decisions

- **Pure functions** — no file I/O, no side effects. Parser takes a string, returns a result.
- **Error-tolerant** — parse errors are collected in `result.errors`, not thrown. Valid statements on other lines still parse.
- **Shared tokenizer** — v1.0 and v1.1 use the same lexer. The difference is grammar, not lexical structure.
- **v1.1 desugars to v1.0** — block syntax compiles to flat triples. The output types are identical.

## What this is NOT

- Not a query engine — for querying, see [trellis-client](https://github.com/trentbrew/trellis-client)'s EQL-S parser and `QueryEngine`.
- Not an EAV store — the consumer is responsible for loading `facts` and `links` into whatever store they use.
- Not a validator — the parser checks syntax, not schema. It won't tell you if `person:sarah` exists or if `rate` should be a number.
