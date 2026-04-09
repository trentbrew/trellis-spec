/**
 * Trellis Data Format — v1.1 Parser
 *
 * Desugars block syntax into flat v1.0 triples, then delegates to the v1.0 parser.
 *
 * Block syntax:
 *   [entity-id]           ← block header (1 term in brackets)
 *     attr  value          ← indented attribute → fact
 *     attr  v1, v2, v3     ← multi-value → multiple facts
 *     (rel  target)        ← block link (2 terms) → link with implied source
 *
 * Arity detection:
 *   [1 term]  = block header
 *   [3 terms] = fact triple (passed through unchanged)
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
import {
  parseBracketExpr,
  parseParenExpr,
  resolveAttr,
  resolveValue,
} from './parser.js';

/** Parse a v1.1 .trellis string (supports block syntax + flat triples). */
export function parseV11(input: string): ParseResult {
  const tokens = tokenize(input);
  const lines = groupTokensByLine(tokens);

  const facts: Fact[] = [];
  const links: Link[] = [];
  const namespaces: Namespace[] = [];
  const schemas: Schema[] = [];
  const imports: Import[] = [];
  const errors: ParseError[] = [];

  let currentEntity: string | null = null;

  for (const lineTokens of lines) {
    const hasIndent = lineTokens.length > 0 && lineTokens[0].kind === 'indent';
    const content = lineTokens.filter(
      (t) =>
        t.kind !== 'indent' &&
        t.kind !== 'comment' &&
        t.kind !== 'newline' &&
        t.kind !== 'eof',
    );

    if (content.length === 0) continue;

    const first = content[0];
    const lineNum = first.line;

    // ── Namespace declaration ────────────────────────────────────────────
    if (first.kind === 'word' && first.value === '@namespace') {
      currentEntity = null;
      if (
        content.length >= 3 &&
        content[1].kind === 'word' &&
        content[2].kind === 'word'
      ) {
        namespaces.push({ prefix: content[1].value, iri: content[2].value });
      } else {
        errors.push({
          line: lineNum,
          message: 'Invalid @namespace declaration',
        });
      }
      continue;
    }

    // ── Schema declaration ────────────────────────────────────────────────
    if (first.kind === 'word' && first.value === '@schema') {
      currentEntity = null;
      if (content.length >= 2 && content[1].kind === 'word') {
        schemas.push({ iri: content[1].value });
      } else {
        errors.push({ line: lineNum, message: 'Invalid @schema declaration' });
      }
      continue;
    }

    // ── Import declaration ────────────────────────────────────────────────
    if (first.kind === 'word' && first.value === '@import') {
      currentEntity = null;
      if (content.length >= 2 && content[1].kind === 'word') {
        imports.push({ path: content[1].value });
      } else {
        errors.push({ line: lineNum, message: 'Invalid @import declaration' });
      }
      continue;
    }

    // ── Top-level bracket expression ─────────────────────────────────────
    if (!hasIndent && first.kind === 'lbracket') {
      const result = parseBracketExpr(content, lineNum);
      if (result.error) {
        errors.push(result.error);
      } else if (result.blockEntity) {
        // Block header: [entity-id]
        currentEntity = result.blockEntity;
      } else if (result.fact) {
        // Regular fact triple: [e a v]
        currentEntity = null;
        facts.push(result.fact);
      }
      continue;
    }

    // ── Top-level paren expression ───────────────────────────────────────
    if (!hasIndent && first.kind === 'lparen') {
      currentEntity = null;
      const result = parseParenExpr(content, lineNum);
      if (result.error) {
        errors.push(result.error);
      } else if (result.link) {
        links.push(result.link);
      } else if (result.blockLink) {
        errors.push({
          line: lineNum,
          message:
            'Two-term link () outside of a block requires a source entity',
        });
      }
      continue;
    }

    // ── Indented content (inside a block) ────────────────────────────────
    if (hasIndent) {
      if (currentEntity === null) {
        errors.push({
          line: lineNum,
          message: 'Indented line outside of a block',
        });
        continue;
      }

      // Indented bracket expression: [e a v] inside a block (pass through)
      if (first.kind === 'lbracket') {
        const result = parseBracketExpr(content, lineNum);
        if (result.error) errors.push(result.error);
        else if (result.fact) facts.push(result.fact);
        else if (result.blockEntity)
          errors.push({
            line: lineNum,
            message: 'Nested block headers are not allowed',
          });
        continue;
      }

      // Indented paren expression: (rel target) — block link
      if (first.kind === 'lparen') {
        const result = parseParenExpr(content, lineNum);
        if (result.error) {
          errors.push(result.error);
        } else if (result.blockLink) {
          links.push({
            e1: currentEntity,
            a: result.blockLink.attr,
            e2: result.blockLink.target,
          });
        } else if (result.link) {
          // Full 3-term link inside a block — pass through as-is
          links.push(result.link);
        }
        continue;
      }

      // Indented attribute line: attr value [, value, value]
      if (first.kind === 'word' || first.kind === 'string') {
        const attr = resolveAttr(first);
        if (attr === null) {
          errors.push({
            line: lineNum,
            message: `Invalid attribute: ${first.value}`,
          });
          continue;
        }

        // Collect values (comma-separated)
        const values = extractValues(content.slice(1));
        if (values.length === 0) {
          errors.push({
            line: lineNum,
            message: `No value for attribute "${attr}"`,
          });
          continue;
        }

        for (const val of values) {
          if (val.error) {
            errors.push({ line: lineNum, message: val.error });
          } else {
            facts.push({ e: currentEntity, a: attr, v: val.value! });
          }
        }
        continue;
      }

      errors.push({
        line: lineNum,
        message: `Unexpected indented token: ${first.value}`,
      });
      continue;
    }

    // ── Unknown top-level line ───────────────────────────────────────────
    currentEntity = null;
    errors.push({ line: lineNum, message: `Unexpected token: ${first.value}` });
  }

  return { facts, links, namespaces, schemas, imports, errors };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

interface ValueResult {
  value?: string | number | boolean | null;
  error?: string;
}

/** Extract comma-separated values from tokens after the attribute name. */
function extractValues(tokens: Token[]): ValueResult[] {
  const results: ValueResult[] = [];

  for (const token of tokens) {
    if (token.kind === 'comma') continue; // skip commas

    const value = resolveValue(token);
    if (value === undefined) {
      results.push({ error: `Invalid value: ${token.value}` });
    } else {
      results.push({ value });
    }
  }

  return results;
}

/** Group a flat token stream into per-line arrays. */
function groupTokensByLine(tokens: Token[]): Token[][] {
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
