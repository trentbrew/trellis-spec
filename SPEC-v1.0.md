# Trellis Data Format — Specification v1.0

**Flat Triples**

## Abstract

Trellis (`.trellis`) is a plain-text data format for representing entities, their attributes, and the relationships between them as flat triples. Each line is a self-contained statement. Files are human-readable without tools, human-writable without installing anything, and natively compatible with standard Unix utilities (`cat`, `grep`, `sort`, `diff`, `wc`).

This specification defines the core grammar: facts, links, comments, namespace declarations, entity IDs, and value types.

---

## 1. File Conventions

- **Extension**: `.trellis`
- **Encoding**: UTF-8
- **Line endings**: LF (`\n`) or CRLF (`\r\n`)
- **Structure**: One statement per line. Blank lines are ignored.
- **Comments**: Lines beginning with `//` (optionally preceded by whitespace) are comments.

A `.trellis` file is a sequence of **statements**. Each statement is one of: a namespace declaration, a fact, a link, a comment, or a blank line.

---

## 2. Grammar

```
file         := statement*
statement    := namespace | schema | import | fact | link | comment | blank

namespace    := '@namespace' WS prefix WS iri
schema       := '@schema' WS iri
import       := '@import' WS path
fact         := '[' WS entity WS attr WS value WS ']' inline-comment?
link         := '(' WS entity WS attr WS entity WS ')' inline-comment?
comment      := WS? '//' any-char*
inline-comment := WS '//' any-char*
blank        := WS?

entity       := namespace-prefix ':' slug (':' index)?
attr         := quoted-string | bare-word
value        := quoted-string | number | boolean | null

quoted-string := '"' (escaped-char | [^"\\])* '"'
bare-word     := [a-zA-Z_] [a-zA-Z0-9_./-]*
number        := '-'? [0-9]+ ('.' [0-9]+)?
boolean       := 'true' | 'false'
null          := 'null'

namespace-prefix := [a-zA-Z] [a-zA-Z0-9-]*
slug             := [a-z0-9] [a-z0-9-]*
index            := [0-9]+
iri              := [^\s]+

WS           := [ \t]+
```

---

## 3. Statements

### 3.1 Namespace Declaration

```trellis
@namespace entities https://trellis.computer/ns/entities
```

A namespace declaration binds a short prefix to a full IRI. This makes the file self-describing — a reader can resolve entity ID prefixes without knowing the filesystem layout.

**Rules:**

- Namespace declarations MUST appear before any facts or links.
- Multiple namespace declarations are allowed.
- Namespace declarations are OPTIONAL. Entity IDs are valid without them.

### 3.2 Schema Declaration

```trellis
@schema https://trellis.computer/schemas/project.trellis
@schema ./schemas/contacts.trellis
```

A schema declaration references a schema definition that describes the types and constraints for entities in this file. Schema declarations are **metadata** — they inform tooling but do not change parsing behavior.

**Rules:**

- Schema declarations MUST appear in the header (before facts or links).
- Multiple schema declarations are allowed (a file may conform to multiple schemas).
- Schema enforcement is OPTIONAL and tool-dependent.

### 3.3 Import Declaration

```trellis
@import ./people.trellis
@import ../shared/organizations.trellis
```

An import declaration includes the contents of another `.trellis` file by reference. Conceptually, the imported file's facts, links, and namespaces are merged into the current file.

**Rules:**

- Import declarations MUST appear in the header (before facts or links).
- Import paths are relative to the importing file.
- Circular imports are a parse error.
- Import resolution is OPTIONAL — parsers MAY ignore imports and treat the file standalone.

### 3.4 Fact

```trellis
[person:sarah  "name"  "Sarah Chen"]
```

A fact asserts: _"This entity has this attribute with this value."_

A fact is enclosed in square brackets `[ ]` and contains exactly three terms:

1. **Entity** — the subject. An entity ID.
2. **Attribute** — the property name. A quoted string or bare word.
3. **Value** — the property value. A quoted string, number, boolean, or null.

### 3.5 Link

```trellis
(person:sarah  "worksFor"  org:acme)
```

A link asserts: _"This entity has this relationship with that entity."_

A link is enclosed in parentheses `( )` and contains exactly three terms:

1. **Source entity** — the subject. An entity ID.
2. **Attribute** — the relationship type. A quoted string or bare word.
3. **Target entity** — the object. An entity ID.

The difference between a fact and a link: a fact's third term is a **value** (string, number, boolean). A link's third term is an **entity ID**.

### 3.6 Comment

```trellis
// This is a comment
```

Comments begin with `//` and extend to the end of the line. They are ignored by parsers.

Comments can appear on their own line or **inline** after a statement:

```trellis
// Full-line comment
[person:sarah  "name"  "Sarah Chen"]  // inline comment
(person:sarah  "worksFor"  org:acme)   // inline comment on a link
```

Inline comments are everything after `//` on the same line, following a complete statement. The parser MUST ignore them.

### 3.7 Blank Line

Blank lines (empty or whitespace-only) are ignored. Use them freely to group related statements for readability.

---

## 4. Entity IDs

Entity IDs are human-readable identifiers with a consistent structure:

```
namespace:slug
namespace:slug:index
```

**Examples:**

```
person:sarah
person:sarah:001
org:creative-agency:001
proj:portfolio-website:001
task:homepage-layout:001
ms:discovery:001
```

**Rules:**

- The **namespace** is a short prefix that categorizes the entity (`person`, `org`, `proj`, `task`, `ms`).
- The **slug** is a kebab-case identifier within the namespace.
- The **index** is an optional numeric suffix for disambiguation. When present, it SHOULD be zero-padded (e.g., `001`).
- Entity IDs are case-sensitive. `person:Sarah` and `person:sarah` are different entities.

**Conventions** (not enforced by the grammar):

- Use lowercase slugs: `person:sarah`, not `person:Sarah`.
- Use kebab-case for multi-word slugs: `org:creative-agency`, not `org:creativeAgency`.
- Use the index when multiple entities might share a slug: `task:design:001`, `task:design:002`.

---

## 5. Value Types

### 5.1 Quoted Strings

```trellis
[person:sarah  "name"  "Sarah Chen"]
[person:sarah  "bio"   "Senior PM with 8+ years experience"]
```

Strings are enclosed in double quotes. Standard escape sequences are supported:

- `\"` — literal double quote
- `\\` — literal backslash
- `\n` — newline
- `\t` — tab

### 5.2 Numbers

```trellis
[person:sarah  "rate"      95]
[person:sarah  "capacity"  40]
[proj:website  "budget"    35000.00]
```

Numbers are bare (unquoted). Integers and floating-point are both supported. Negative numbers use a leading `-`.

### 5.3 Booleans

```trellis
[proj:website  "active"   true]
[task:design   "blocked"  false]
```

Booleans are the bare words `true` and `false`.

### 5.4 Null

```trellis
[person:sarah  "middleName"  null]
[task:design   "completedDate"  null]
```

The bare word `null` represents the absence of a value. Use it to explicitly state that an attribute has no value, as opposed to omitting the fact entirely (which is silent).

### 5.5 Timestamps

Timestamps are represented as ISO 8601 strings:

```trellis
[task:design  "dueDate"      "2024-03-15"]
[task:design  "createdAt"    "2024-01-10T09:30:00Z"]
[task:design  "completedAt"  "2024-03-14T17:45:00-07:00"]
```

There is no dedicated timestamp type. Dates and datetimes are quoted strings. Parsers MAY recognize ISO 8601 patterns for downstream type coercion, but this is not required.

**Convention:** Use `"YYYY-MM-DD"` for dates, `"YYYY-MM-DDThh:mm:ssZ"` for datetimes.

---

## 6. Attributes

Attributes can be written as quoted strings or bare words:

```trellis
// These are equivalent:
[person:sarah  "name"  "Sarah Chen"]
[person:sarah  name    "Sarah Chen"]
```

**Quoted attributes** can contain any characters including spaces, dots, and special characters.

**Bare word attributes** are unquoted and limited to: letters, digits, underscores, dots, slashes, and hyphens. They MUST start with a letter or underscore.

**Convention:** Use quoted attributes for clarity and consistency. Bare words are a convenience for simple, ASCII-only attribute names.

---

## 7. Properties

### 7.1 Cat-Safe

Concatenating two valid `.trellis` files produces a valid `.trellis` file (assuming namespace declarations are compatible or absent).

```sh
cat people.trellis projects.trellis > all.trellis
```

### 7.2 Grep-Safe

Every fact and link is a complete, self-contained statement on one line. Searching with `grep` returns meaningful results:

```sh
grep 'person:sarah' *.trellis
```

Every hit includes the entity, attribute, and value — no surrounding context needed.

### 7.3 Diff-Friendly

Because each line is a complete statement, `diff` and `git diff` produce minimal, meaningful changesets:

```diff
- [person:sarah  "role"  "Project Manager"]
+ [person:sarah  "role"  "Senior Project Manager"]
```

### 7.4 Sort-Stable

Lines can be sorted without breaking validity:

```sh
sort people.trellis
```

Sorting groups all facts for the same entity together (since entity IDs sort lexically).

---

## 8. Examples

### 8.1 Minimal Valid File

```trellis
[person:sarah  "name"  "Sarah Chen"]
```

One fact. One line. Valid.

### 8.2 A Person

```trellis
[person:sarah  "type"   "Person"]
[person:sarah  "name"   "Sarah Chen"]
[person:sarah  "email"  "sarah@creativeagency.com"]
[person:sarah  "role"   "Project Manager"]
[person:sarah  "rate"   95]
```

### 8.3 Multi-Value Attributes

Multi-value attributes are expressed as multiple facts with the same entity and attribute:

```trellis
[person:sarah  "skills"  "Project Management"]
[person:sarah  "skills"  "Client Relations"]
[person:sarah  "skills"  "Agile"]
[person:sarah  "skills"  "Scrum"]
```

### 8.4 Entities with Links

```trellis
// People
[person:sarah  "type"  "Person"]
[person:sarah  "name"  "Sarah Chen"]
[person:sarah  "role"  "Project Manager"]

[person:marcus  "type"  "Person"]
[person:marcus  "name"  "Marcus Rodriguez"]
[person:marcus  "role"  "Lead Developer"]

// Organization
[org:acme  "type"  "Organization"]
[org:acme  "name"  "Acme Corp"]

// Relationships
(person:sarah   "worksFor"  org:acme)
(person:marcus  "worksFor"  org:acme)
```

### 8.5 Namespaces

```trellis
@namespace entities https://trellis.computer/ns/entities
@namespace finance  https://trellis.computer/ns/finance

[person:sarah  "type"  "Person"]
[person:sarah  "name"  "Sarah Chen"]

[acc:checking  "type"     "Account"]
[acc:checking  "balance"  4250.00]

(acc:checking  "ownedBy"  person:sarah)
```

### 8.6 A Complete Domain

```trellis
// A design agency and its first client project.

// People
[person:sarah:001   "type"   "Person"]
[person:sarah:001   "name"   "Sarah Chen"]
[person:sarah:001   "role"   "Project Manager"]
[person:sarah:001   "rate"   95]

[person:marcus:001  "type"   "Person"]
[person:marcus:001  "name"   "Marcus Rodriguez"]
[person:marcus:001  "role"   "Lead Developer"]
[person:marcus:001  "rate"   85]

// Organization
[org:creative-agency:001  "type"      "Organization"]
[org:creative-agency:001  "name"      "Creative Agency"]
[org:creative-agency:001  "industry"  "Design & Development"]

// Project
[proj:portfolio:001  "type"       "Project"]
[proj:portfolio:001  "name"       "TechStart Portfolio"]
[proj:portfolio:001  "status"     "active"]
[proj:portfolio:001  "budget"     35000]
[proj:portfolio:001  "startDate"  "2024-01-15"]

// Links — who works where, who leads what
(person:sarah:001   "worksFor"  org:creative-agency:001)
(person:marcus:001  "worksFor"  org:creative-agency:001)
(proj:portfolio:001 "lead"      person:sarah:001)
(proj:portfolio:001 "member"    person:marcus:001)
```

---

## 9. Non-Goals (v1.0)

The following are explicitly **out of scope** for v1.0:

- **Block syntax** — grouping attributes under an entity header (see [SPEC-v1.1](./SPEC-v1.1.md))
- **Inline queries** — embedding TQL queries in data files
- **Schema enforcement** — validating facts against schema constraints (schemas can be declared but not enforced)
- **Import resolution** — actually loading imported files (imports can be declared but resolution is tool-dependent)
- **Nested values** — objects or arrays as values (use multiple facts instead)

These may be addressed in future versions. The v1.0 grammar is intentionally minimal: every feature that can be deferred, is deferred.

---

## 10. MIME Type

The recommended MIME type for `.trellis` files is:

```
text/trellis
```

Until registered, `text/plain` is acceptable.

---

## 11. Comparison to Other Formats

| Property                     | CSV        | JSON     | JSON-LD    | N-Triples | `.trellis` |
| ---------------------------- | ---------- | -------- | ---------- | --------- | ---------- |
| Human-writable without tools | Yes        | Mostly   | No         | Mostly    | Yes        |
| Represents relationships     | No         | Embedded | Yes        | Yes       | Yes        |
| Queryable without runtime    | No         | No       | No         | No        | With TQL   |
| Cat-safe                     | Yes        | No       | No         | Yes       | Yes        |
| Grep-safe                    | Row-level  | No       | No         | Yes       | Yes        |
| Self-describing              | Header row | Keys     | `@context` | IRIs      | Entity IDs |
| Cognitive cost to produce    | Very low   | Low      | High       | Medium    | Low        |
