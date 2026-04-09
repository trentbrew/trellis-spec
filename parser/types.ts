/**
 * Trellis Data Format — Core Types
 *
 * Shared types for the reference parser (v1.0 and v1.1).
 */

// ─────────────────────────────────────────────────────────────────────────────
// Data Primitives
// ─────────────────────────────────────────────────────────────────────────────

/** A fact asserts: "entity has attribute with value." */
export interface Fact {
  e: string;
  a: string;
  v: string | number | boolean | null;
}

/** A link asserts: "source entity has relationship with target entity." */
export interface Link {
  e1: string;
  a: string;
  e2: string;
}

/** A namespace declaration binds a prefix to an IRI. */
export interface Namespace {
  prefix: string;
  iri: string;
}

/** A schema declaration references a schema definition. */
export interface Schema {
  iri: string;
}

/** An import declaration references another .trellis file. */
export interface Import {
  path: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Parse Result
// ─────────────────────────────────────────────────────────────────────────────

export interface ParseError {
  line: number;
  message: string;
}

export interface ParseResult {
  facts: Fact[];
  links: Link[];
  namespaces: Namespace[];
  schemas: Schema[];
  imports: Import[];
  errors: ParseError[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Token Types (used by tokenizer)
// ─────────────────────────────────────────────────────────────────────────────

export type TokenKind =
  | 'lbracket' // [
  | 'rbracket' // ]
  | 'lparen' // (
  | 'rparen' // )
  | 'comma' // ,
  | 'string' // "quoted string"
  | 'number' // 42, 3.14, -1
  | 'boolean' // true, false
  | 'null' // null
  | 'word' // bare word (entity IDs, bare attrs, @namespace)
  | 'newline' // line boundary
  | 'indent' // leading whitespace (v1.1)
  | 'comment' // // ...
  | 'eof'; // end of input

export interface Token {
  kind: TokenKind;
  value: string;
  line: number;
  col: number;
}
