/**
 * Trellis Data Format — Tokenizer
 *
 * Converts a raw .trellis string into a flat token stream.
 * Shared by both v1.0 (flat triples) and v1.1 (block syntax) parsers.
 */

import type { Token, TokenKind } from './types.js';

/**
 * Tokenize a .trellis file string into a stream of tokens.
 *
 * The tokenizer is line-oriented:
 * - Each line starts with an optional `indent` token (if leading whitespace)
 * - Followed by content tokens
 * - Followed by a `newline` token
 * - The stream ends with an `eof` token
 */
export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  const lines = input.split(/\r?\n/);

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const lineNum = lineIdx + 1;
    let col = 0;

    // Detect leading indentation
    const indentMatch = line.match(/^([ \t]+)/);
    if (indentMatch) {
      tokens.push({
        kind: 'indent',
        value: indentMatch[1],
        line: lineNum,
        col: 1,
      });
      col = indentMatch[1].length;
    }

    // Tokenize the rest of the line
    while (col < line.length) {
      const ch = line[col];

      // Skip whitespace (non-leading)
      if (ch === ' ' || ch === '\t') {
        col++;
        continue;
      }

      // Comment — consume rest of line
      if (ch === '/' && col + 1 < line.length && line[col + 1] === '/') {
        tokens.push({
          kind: 'comment',
          value: line.slice(col),
          line: lineNum,
          col: col + 1,
        });
        col = line.length;
        continue;
      }

      // Single-character symbols
      if (ch === '[') {
        tokens.push({
          kind: 'lbracket',
          value: '[',
          line: lineNum,
          col: col + 1,
        });
        col++;
        continue;
      }
      if (ch === ']') {
        tokens.push({
          kind: 'rbracket',
          value: ']',
          line: lineNum,
          col: col + 1,
        });
        col++;
        continue;
      }
      if (ch === '(') {
        tokens.push({
          kind: 'lparen',
          value: '(',
          line: lineNum,
          col: col + 1,
        });
        col++;
        continue;
      }
      if (ch === ')') {
        tokens.push({
          kind: 'rparen',
          value: ')',
          line: lineNum,
          col: col + 1,
        });
        col++;
        continue;
      }
      if (ch === ',') {
        tokens.push({ kind: 'comma', value: ',', line: lineNum, col: col + 1 });
        col++;
        continue;
      }

      // Quoted string
      if (ch === '"') {
        const startCol = col;
        col++; // skip opening quote
        let str = '';
        while (col < line.length && line[col] !== '"') {
          if (line[col] === '\\' && col + 1 < line.length) {
            const next = line[col + 1];
            if (next === '"') {
              str += '"';
              col += 2;
            } else if (next === '\\') {
              str += '\\';
              col += 2;
            } else if (next === 'n') {
              str += '\n';
              col += 2;
            } else if (next === 't') {
              str += '\t';
              col += 2;
            } else {
              str += next;
              col += 2;
            }
          } else {
            str += line[col];
            col++;
          }
        }
        if (col < line.length) col++; // skip closing quote
        tokens.push({
          kind: 'string',
          value: str,
          line: lineNum,
          col: startCol + 1,
        });
        continue;
      }

      // Number (including negative)
      if (ch === '-' || (ch >= '0' && ch <= '9')) {
        const startCol = col;
        // Peek ahead: only treat '-' as number start if followed by digit
        if (ch === '-') {
          if (
            col + 1 < line.length &&
            line[col + 1] >= '0' &&
            line[col + 1] <= '9'
          ) {
            col++;
          } else {
            // Not a number, treat as part of a word
            const wordStart = col;
            while (col < line.length && !isDelimiter(line[col])) col++;
            tokens.push({
              kind: 'word',
              value: line.slice(wordStart, col),
              line: lineNum,
              col: wordStart + 1,
            });
            continue;
          }
        }
        while (col < line.length && line[col] >= '0' && line[col] <= '9') col++;
        if (col < line.length && line[col] === '.') {
          col++;
          while (col < line.length && line[col] >= '0' && line[col] <= '9')
            col++;
        }
        tokens.push({
          kind: 'number',
          value: line.slice(startCol, col),
          line: lineNum,
          col: startCol + 1,
        });
        continue;
      }

      // Word (bare word, entity ID, @namespace, boolean)
      if (!isDelimiter(ch)) {
        const startCol = col;
        while (col < line.length && !isDelimiter(line[col])) col++;
        const word = line.slice(startCol, col);

        if (word === 'true' || word === 'false') {
          tokens.push({
            kind: 'boolean',
            value: word,
            line: lineNum,
            col: startCol + 1,
          });
        } else if (word === 'null') {
          tokens.push({
            kind: 'null',
            value: word,
            line: lineNum,
            col: startCol + 1,
          });
        } else {
          tokens.push({
            kind: 'word',
            value: word,
            line: lineNum,
            col: startCol + 1,
          });
        }
        continue;
      }

      // Unknown character — skip
      col++;
    }

    tokens.push({
      kind: 'newline',
      value: '\n',
      line: lineNum,
      col: line.length + 1,
    });
  }

  tokens.push({ kind: 'eof', value: '', line: lines.length + 1, col: 1 });
  return tokens;
}

/** Characters that terminate a word token. */
function isDelimiter(ch: string): boolean {
  return (
    ch === ' ' ||
    ch === '\t' ||
    ch === '[' ||
    ch === ']' ||
    ch === '(' ||
    ch === ')' ||
    ch === ',' ||
    ch === '"'
  );
}
