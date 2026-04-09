/**
 * Trellis Data Format — v1.0 Parser
 *
 * Parses flat triples: facts [e a v], links (e1 a e2), namespaces, comments.
 * Each line is self-contained — no state carried between lines.
 *
 * Usage:
 *   import { parse } from './parser.js'
 *   const result = parse(trellisFileString)
 *   // result.facts, result.links, result.namespaces, result.errors
 */

import type {
  Fact,
  Link,
  Namespace,
  Schema,
  Import,
  ParseResult,
  ParseError,
  Token,
} from './types.js';
import { tokenize } from './tokenizer.js';

/** Parse a v1.0 .trellis string into facts, links, and namespaces. */
export function parse(input: string): ParseResult {
  const tokens = tokenize(input);
  return parseTokens(tokens);
}

/** Parse a pre-tokenized stream (useful for v1.1 desugaring). */
export function parseTokens(tokens: Token[]): ParseResult {
  const facts: Fact[] = [];
  const links: Link[] = [];
  const namespaces: Namespace[] = [];
  const schemas: Schema[] = [];
  const imports: Import[] = [];
  const errors: ParseError[] = [];

  const lines = groupByLine(tokens);

  for (const lineTokens of lines) {
    // Filter out indent, comment, newline, eof — get content tokens
    const content = lineTokens.filter(
      (t) =>
        t.kind !== 'indent' &&
        t.kind !== 'comment' &&
        t.kind !== 'newline' &&
        t.kind !== 'eof',
    );

    if (content.length === 0) continue;

    const first = content[0];

    // Namespace declaration: @namespace prefix iri
    if (first.kind === 'word' && first.value === '@namespace') {
      if (
        content.length >= 3 &&
        content[1].kind === 'word' &&
        content[2].kind === 'word'
      ) {
        namespaces.push({ prefix: content[1].value, iri: content[2].value });
      } else {
        errors.push({
          line: first.line,
          message:
            'Invalid @namespace declaration. Expected: @namespace <prefix> <iri>',
        });
      }
      continue;
    }

    // Schema declaration: @schema iri
    if (first.kind === 'word' && first.value === '@schema') {
      if (content.length >= 2 && content[1].kind === 'word') {
        schemas.push({ iri: content[1].value });
      } else {
        errors.push({
          line: first.line,
          message: 'Invalid @schema declaration. Expected: @schema <iri>',
        });
      }
      continue;
    }

    // Import declaration: @import path
    if (first.kind === 'word' && first.value === '@import') {
      if (content.length >= 2 && content[1].kind === 'word') {
        imports.push({ path: content[1].value });
      } else {
        errors.push({
          line: first.line,
          message: 'Invalid @import declaration. Expected: @import <path>',
        });
      }
      continue;
    }

    // Fact: [ entity attr value ]
    if (first.kind === 'lbracket') {
      const result = parseBracketExpr(content, first.line);
      if (result.error) {
        errors.push(result.error);
      } else if (result.fact) {
        facts.push(result.fact);
      }
      continue;
    }

    // Link: ( source attr target )
    if (first.kind === 'lparen') {
      const result = parseParenExpr(content, first.line);
      if (result.error) {
        errors.push(result.error);
      } else if (result.link) {
        links.push(result.link);
      }
      continue;
    }

    // Unknown line
    errors.push({
      line: first.line,
      message: `Unexpected token: ${first.value}`,
    });
  }

  return { facts, links, namespaces, schemas, imports, errors };
}

// ─────────────────────────────────────────────────────────────────────────────
// Bracket expressions: [entity attr value] (fact) or [entity] (block header)
// ─────────────────────────────────────────────────────────────────────────────

export interface BracketResult {
  fact?: Fact;
  blockEntity?: string; // For v1.1: single-term = block header
  error?: ParseError;
}

export function parseBracketExpr(tokens: Token[], line: number): BracketResult {
  // Expect: lbracket ... rbracket
  const inner = tokens.slice(1); // skip lbracket
  const closeIdx = inner.findIndex((t) => t.kind === 'rbracket');
  if (closeIdx === -1) {
    return { error: { line, message: 'Missing closing bracket ]' } };
  }

  const terms = inner.slice(0, closeIdx);

  // 1 term = block header (v1.1)
  if (terms.length === 1) {
    const entity = resolveEntity(terms[0]);
    if (entity === null) {
      return {
        error: { line, message: `Invalid entity ID: ${terms[0].value}` },
      };
    }
    return { blockEntity: entity };
  }

  // 3 terms = fact
  if (terms.length === 3) {
    const entity = resolveEntity(terms[0]);
    const attr = resolveAttr(terms[1]);
    const value = resolveValue(terms[2]);

    if (entity === null)
      return {
        error: { line, message: `Invalid entity ID: ${terms[0].value}` },
      };
    if (attr === null)
      return {
        error: { line, message: `Invalid attribute: ${terms[1].value}` },
      };
    if (value === undefined)
      return { error: { line, message: `Invalid value: ${terms[2].value}` } };

    return { fact: { e: entity, a: attr, v: value } };
  }

  return {
    error: {
      line,
      message: `Expected 1 or 3 terms inside [], got ${terms.length}`,
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Paren expressions: (source attr target) — links
// ─────────────────────────────────────────────────────────────────────────────

export interface ParenResult {
  link?: Link;
  blockLink?: { attr: string; target: string }; // For v1.1: 2-term block link
  error?: ParseError;
}

export function parseParenExpr(tokens: Token[], line: number): ParenResult {
  const inner = tokens.slice(1); // skip lparen
  const closeIdx = inner.findIndex((t) => t.kind === 'rparen');
  if (closeIdx === -1) {
    return { error: { line, message: 'Missing closing paren )' } };
  }

  const terms = inner.slice(0, closeIdx);

  // 2 terms = block link (v1.1, source implied by block entity)
  if (terms.length === 2) {
    const attr = resolveAttr(terms[0]);
    const target = resolveEntity(terms[1]);
    if (attr === null)
      return {
        error: { line, message: `Invalid attribute: ${terms[0].value}` },
      };
    if (target === null)
      return {
        error: { line, message: `Invalid entity ID: ${terms[1].value}` },
      };
    return { blockLink: { attr, target } };
  }

  // 3 terms = full link
  if (terms.length === 3) {
    const source = resolveEntity(terms[0]);
    const attr = resolveAttr(terms[1]);
    const target = resolveEntity(terms[2]);
    if (source === null)
      return {
        error: { line, message: `Invalid entity ID: ${terms[0].value}` },
      };
    if (attr === null)
      return {
        error: { line, message: `Invalid attribute: ${terms[1].value}` },
      };
    if (target === null)
      return {
        error: { line, message: `Invalid entity ID: ${terms[2].value}` },
      };
    return { link: { e1: source, a: attr, e2: target } };
  }

  return {
    error: {
      line,
      message: `Expected 2 or 3 terms inside (), got ${terms.length}`,
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Term resolution
// ─────────────────────────────────────────────────────────────────────────────

/** Resolve a token to an entity ID string. Entity IDs are bare words containing ':'. */
function resolveEntity(token: Token): string | null {
  if (token.kind === 'word' && token.value.includes(':')) return token.value;
  if (token.kind === 'word') return token.value; // Allow simple bare words as entity IDs
  return null;
}

/** Resolve a token to an attribute string. */
function resolveAttr(token: Token): string | null {
  if (token.kind === 'string') return token.value;
  if (token.kind === 'word') return token.value;
  return null;
}

/**
 * Resolve a token to a value (string, number, boolean, or null).
 * Returns undefined if the token cannot be resolved to a value.
 */
function resolveValue(
  token: Token,
): string | number | boolean | null | undefined {
  if (token.kind === 'string') return token.value;
  if (token.kind === 'number') return Number(token.value);
  if (token.kind === 'boolean') return token.value === 'true';
  if (token.kind === 'null') return null;
  // Allow bare words as string values (entity refs in value position become strings)
  if (token.kind === 'word') return token.value;
  return undefined;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Group a flat token stream into per-line arrays. */
function groupByLine(tokens: Token[]): Token[][] {
  const lines: Token[][] = [];
  let current: Token[] = [];

  for (const token of tokens) {
    if (token.kind === 'newline' || token.kind === 'eof') {
      if (current.length > 0) {
        lines.push(current);
      }
      current = [];
    } else {
      current.push(token);
    }
  }

  if (current.length > 0) lines.push(current);
  return lines;
}

// Re-export helpers for v1.1 parser
export { resolveEntity, resolveAttr, resolveValue, groupByLine };
