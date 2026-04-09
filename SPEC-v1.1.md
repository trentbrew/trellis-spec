# Trellis Data Format — Specification v1.1

**Block Syntax**

## Abstract

This specification extends [v1.0](./SPEC-v1.0.md) with **block syntax** — a grouping sugar that lets you declare an entity once and list its attributes indented below. Block syntax compiles to flat v1.0 triples. It adds no new semantics, only ergonomics.

The goal: reduce repetition when authoring entities by hand, while preserving the flat-triple data model underneath.

---

## 1. Motivation

In v1.0, describing a person requires repeating the entity ID on every line:

```trellis
[person:sarah  "type"   "Person"]
[person:sarah  "name"   "Sarah Chen"]
[person:sarah  "email"  "sarah@creativeagency.com"]
[person:sarah  "role"   "Project Manager"]
[person:sarah  "rate"   95]
```

This is correct, complete, and grep-safe — but repetitive to write by hand. For files with many entities, the entity ID prefix becomes noise.

Block syntax solves this:

```trellis
[person:sarah]
  type   "Person"
  name   "Sarah Chen"
  email  "sarah@creativeagency.com"
  role   "Project Manager"
  rate   95
```

Same data. Same meaning. Less typing.

---

## 2. Grammar Extension

Block syntax adds one new production to the v1.0 grammar:

```
statement    := namespace | fact | link | block | comment | blank

block        := block-header NL block-body
block-header := '[' WS entity WS ']'
block-body   := (block-attr | block-link | comment | blank)*
block-attr   := INDENT attr WS value-list NL
block-link   := INDENT link NL
value-list   := value (',' WS? value)*

INDENT       := [ \t]+   // one or more spaces or tabs
```

### 2.1 Arity Detection

The square bracket `[ ]` syntax is overloaded:

- **`[entity attr value]`** — three terms → a **fact** (v1.0)
- **`[entity]`** — one term → a **block header** (v1.1)

The parser counts terms inside the brackets:
- **1 term** = block header (entity declaration)
- **3 terms** = fact triple

This is unambiguous. Two terms inside brackets is a parse error.

---

## 3. Block Structure

### 3.1 Block Header

```trellis
[person:sarah]
```

A block header declares the **current entity**. It is a single entity ID enclosed in square brackets on its own line.

### 3.2 Block Attributes

```trellis
[person:sarah]
  name   "Sarah Chen"
  role   "Project Manager"
  rate   95
```

Indented lines after a block header are attributes. Each line contains:
1. **Attribute** — a bare word or quoted string
2. **Value** — a quoted string, number, or boolean

The attribute line compiles to a fact: `[current-entity attr value]`.

### 3.3 Multi-Value Attributes

```trellis
[person:sarah]
  skills  "Project Management", "Client Relations", "Agile"
```

Multiple values on one line, separated by commas, compile to multiple facts:

```trellis
[person:sarah  "skills"  "Project Management"]
[person:sarah  "skills"  "Client Relations"]
[person:sarah  "skills"  "Agile"]
```

### 3.4 Block Links

Links inside a block use the standard `( )` syntax, indented:

```trellis
[person:sarah]
  name  "Sarah Chen"
  role  "Project Manager"
  (worksFor  org:creative-agency:001)
```

An indented link inside a block is shorthand — the source entity is implied:

```trellis
// The above compiles to:
[person:sarah  "name"  "Sarah Chen"]
[person:sarah  "role"  "Project Manager"]
(person:sarah  "worksFor"  org:creative-agency:001)
```

**Rules for block links:**
- Indented `(attr target)` — two terms → source is the current block entity
- Top-level `(source attr target)` — three terms → explicit source (standard v1.0 link)

---

## 4. Mixed Mode

Blocks and flat triples can coexist in the same file:

```trellis
@namespace entities https://trellis.computer/ns/entities

// Block syntax for entities with many attributes
[person:sarah]
  type    "Person"
  name    "Sarah Chen"
  email   "sarah@creativeagency.com"
  role    "Project Manager"
  rate    95

[person:marcus]
  type    "Person"
  name    "Marcus Rodriguez"
  role    "Lead Developer"
  rate    85

// Flat triples for simple facts
[org:acme  "type"  "Organization"]
[org:acme  "name"  "Acme Corp"]

// Top-level links
(person:sarah   "worksFor"  org:acme)
(person:marcus  "worksFor"  org:acme)
```

### 4.1 Block Termination

A block ends when:
- A new block header `[entity]` appears
- A top-level (non-indented) fact or link appears
- A namespace declaration appears
- End of file

Blank lines and comments do NOT terminate a block:

```trellis
[person:sarah]
  name   "Sarah Chen"

  // Contact info
  email  "sarah@acme.com"
  phone  "+1-555-0123"
```

This is one block. The blank line and comment are inside it.

---

## 5. Compilation Rules

Block syntax is **sugar**. Every v1.1 file has an equivalent v1.0 representation. The compilation rules are:

| Block syntax | Compiles to (v1.0) |
|---|---|
| `[entity]` + indented `attr value` | `[entity attr value]` |
| `[entity]` + indented `attr v1, v2, v3` | `[entity attr v1]` `[entity attr v2]` `[entity attr v3]` |
| `[entity]` + indented `(rel target)` | `(entity rel target)` |
| `[entity attr value]` (3 terms) | `[entity attr value]` (unchanged) |
| `(src rel tgt)` (top-level) | `(src rel tgt)` (unchanged) |

A conformant v1.1 parser MUST produce the same EAV triples and links as if the file had been written in flat v1.0 syntax.

---

## 6. Indentation

- Indentation uses **spaces or tabs** (but not a mix within a single file).
- The exact indentation depth is not significant — any non-zero indentation marks a line as part of a block body.
- **Convention:** Use 2 spaces.

---

## 7. Examples

### 7.1 Person with Links

```trellis
[person:sarah:001]
  type      "Person"
  name      "Sarah Chen"
  email     "sarah@creativeagency.com"
  role      "Project Manager"
  skills    "Project Management", "Client Relations", "Agile", "Scrum"
  rate      95
  capacity  40
  (worksFor  org:creative-agency:001)
```

Compiles to 10 v1.0 statements (8 facts + 1 multi-value expansion + 1 link = 11 facts + 1 link).

### 7.2 Project with Team

```trellis
[proj:portfolio:001]
  type        "Project"
  name        "TechStart Portfolio Website"
  status      "active"
  budget      35000
  startDate   "2024-01-15"
  targetDate  "2024-04-30"
  priority    "high"
  tags        "web-design", "portfolio", "react", "startup"
  (client  org:techstart:001)
  (lead    person:sarah:001)
  (member  person:marcus:001)
  (member  person:emma:001)
```

### 7.3 Task Board

```trellis
[task:homepage:001]
  type      "Task"
  title     "Homepage Layout Implementation"
  status    "in-progress"
  priority  "high"
  points    8
  dueDate   "2024-03-15"
  tags      "development", "frontend"
  (assignee   person:marcus:001)
  (project    proj:portfolio:001)
  (milestone  ms:mvp:001)

[task:case-studies:001]
  type      "Task"
  title     "Case Studies Component"
  status    "in-progress"
  priority  "medium"
  points    6
  dueDate   "2024-03-20"
  tags      "development", "frontend"
  (assignee   person:marcus:001)
  (project    proj:portfolio:001)
  (milestone  ms:mvp:001)
```

### 7.4 Mixed with Flat Triples

```trellis
// Milestones are simple — flat triples work fine
[ms:discovery:001  "type"    "Milestone"]
[ms:discovery:001  "name"    "Discovery Complete"]
[ms:discovery:001  "status"  "completed"]
[ms:discovery:001  "dueDate" "2024-01-20"]

[ms:mvp:001  "type"    "Milestone"]
[ms:mvp:001  "name"    "MVP Launch Ready"]
[ms:mvp:001  "status"  "in-progress"]
[ms:mvp:001  "dueDate" "2024-03-25"]

// Projects are complex — block syntax is cleaner
[proj:portfolio:001]
  type    "Project"
  name    "TechStart Portfolio"
  status  "active"
  budget  35000
  (lead  person:sarah:001)

// Top-level links for cross-cutting relationships
(ms:discovery:001  "project"  proj:portfolio:001)
(ms:mvp:001        "project"  proj:portfolio:001)
```

---

## 8. Non-Goals (v1.1)

- **Nesting blocks** — blocks are one level deep. No block-inside-block.
- **Block-level links with values** — links inside blocks are always `(rel target)`. Link attributes (edge properties) are not supported.
- **Conditional or computed attributes** — all values are literal.
- **Inline comments** — comments on the same line as an attribute.

---

## 9. Compatibility

- Every valid v1.0 file is a valid v1.1 file.
- Every v1.1 file can be compiled to an equivalent v1.0 file.
- Parsers that only support v1.0 can read v1.1 files by first running the compilation step (block → flat triples).
