import { describe, it, expect } from 'vitest';
import { tokenize } from '../tokenizer.js';

describe('tokenizer', () => {
  it('tokenizes a simple fact', () => {
    const tokens = tokenize('[person:sarah  "name"  "Sarah Chen"]');
    const kinds = tokens.map((t) => t.kind);
    expect(kinds).toEqual([
      'lbracket',
      'word',
      'string',
      'string',
      'rbracket',
      'newline',
      'eof',
    ]);
    expect(tokens[1].value).toBe('person:sarah');
    expect(tokens[2].value).toBe('name');
    expect(tokens[3].value).toBe('Sarah Chen');
  });

  it('tokenizes a link', () => {
    const tokens = tokenize('(person:sarah  "worksFor"  org:acme)');
    const kinds = tokens.map((t) => t.kind);
    expect(kinds).toEqual([
      'lparen',
      'word',
      'string',
      'word',
      'rparen',
      'newline',
      'eof',
    ]);
  });

  it('tokenizes numbers', () => {
    const tokens = tokenize('[person:sarah  "rate"  95]');
    const numToken = tokens.find((t) => t.kind === 'number');
    expect(numToken).toBeDefined();
    expect(numToken!.value).toBe('95');
  });

  it('tokenizes negative numbers', () => {
    const tokens = tokenize('[account:test  "balance"  -42.50]');
    const numToken = tokens.find((t) => t.kind === 'number');
    expect(numToken).toBeDefined();
    expect(numToken!.value).toBe('-42.50');
  });

  it('tokenizes booleans', () => {
    const tokens = tokenize('[proj:test  "active"  true]');
    const boolToken = tokens.find((t) => t.kind === 'boolean');
    expect(boolToken).toBeDefined();
    expect(boolToken!.value).toBe('true');
  });

  it('tokenizes comments', () => {
    const tokens = tokenize('// This is a comment');
    const comment = tokens.find((t) => t.kind === 'comment');
    expect(comment).toBeDefined();
    expect(comment!.value).toBe('// This is a comment');
  });

  it('tokenizes @namespace declarations', () => {
    const tokens = tokenize(
      '@namespace entities https://trellis.computer/ns/entities',
    );
    const words = tokens.filter((t) => t.kind === 'word');
    expect(words.map((w) => w.value)).toEqual([
      '@namespace',
      'entities',
      'https://trellis.computer/ns/entities',
    ]);
  });

  it('handles escaped characters in strings', () => {
    const tokens = tokenize('[test:x  "desc"  "line1\\nline2"]');
    const strToken = tokens.filter((t) => t.kind === 'string')[1];
    expect(strToken.value).toBe('line1\nline2');
  });

  it('handles escaped quotes in strings', () => {
    const tokens = tokenize('[test:x  "desc"  "she said \\"hello\\""]');
    const strToken = tokens.filter((t) => t.kind === 'string')[1];
    expect(strToken.value).toBe('she said "hello"');
  });

  it('tokenizes indentation', () => {
    const tokens = tokenize('  name  "Sarah"');
    expect(tokens[0].kind).toBe('indent');
    expect(tokens[0].value).toBe('  ');
  });

  it('tokenizes commas', () => {
    const tokens = tokenize('  skills  "React", "TypeScript", "Node.js"');
    const commas = tokens.filter((t) => t.kind === 'comma');
    expect(commas.length).toBe(2);
  });

  it('handles multiple lines', () => {
    const input = `[person:a  "name"  "Alice"]
[person:b  "name"  "Bob"]`;
    const tokens = tokenize(input);
    const newlines = tokens.filter((t) => t.kind === 'newline');
    expect(newlines.length).toBe(2);
  });

  it('tracks line numbers correctly', () => {
    const input = `// comment
[person:a  "name"  "Alice"]

[person:b  "name"  "Bob"]`;
    const tokens = tokenize(input);
    const lbrackets = tokens.filter((t) => t.kind === 'lbracket');
    expect(lbrackets[0].line).toBe(2);
    expect(lbrackets[1].line).toBe(4);
  });

  it('handles empty input', () => {
    const tokens = tokenize('');
    const kinds = tokens.map((t) => t.kind);
    expect(kinds).toEqual(['newline', 'eof']);
  });

  it('handles bare word attributes', () => {
    const tokens = tokenize('[person:sarah  name  "Sarah Chen"]');
    expect(tokens[2].kind).toBe('word');
    expect(tokens[2].value).toBe('name');
  });

  it('tokenizes floating point numbers', () => {
    const tokens = tokenize('[proj:x  "budget"  35000.00]');
    const numToken = tokens.find((t) => t.kind === 'number');
    expect(numToken!.value).toBe('35000.00');
  });

  it('tokenizes null', () => {
    const tokens = tokenize('[person:sarah  "middleName"  null]');
    const nullToken = tokens.find((t) => t.kind === 'null');
    expect(nullToken).toBeDefined();
    expect(nullToken!.value).toBe('null');
  });

  it('tokenizes inline comments after facts', () => {
    const tokens = tokenize('[person:sarah  "rate"  95]  // hourly rate');
    const comment = tokens.find((t) => t.kind === 'comment');
    expect(comment).toBeDefined();
    expect(comment!.value).toBe('// hourly rate');
    // The fact tokens should still be present
    expect(tokens.filter((t) => t.kind === 'number').length).toBe(1);
  });

  it('tokenizes @schema declarations', () => {
    const tokens = tokenize(
      '@schema https://trellis.computer/schemas/contacts.trellis',
    );
    const words = tokens.filter((t) => t.kind === 'word');
    expect(words[0].value).toBe('@schema');
    expect(words[1].value).toBe(
      'https://trellis.computer/schemas/contacts.trellis',
    );
  });

  it('tokenizes @import declarations', () => {
    const tokens = tokenize('@import ./contacts.trellis');
    const words = tokens.filter((t) => t.kind === 'word');
    expect(words[0].value).toBe('@import');
    expect(words[1].value).toBe('./contacts.trellis');
  });

  it('tokenizes unicode strings', () => {
    const tokens = tokenize('[person:tanaka  "name"  "田中太郎"]');
    const strTokens = tokens.filter((t) => t.kind === 'string');
    expect(strTokens[1].value).toBe('田中太郎');
  });

  it('tokenizes emoji in strings', () => {
    const tokens = tokenize('[org:lab  "name"  "🚀 Rocket Labs"]');
    const strTokens = tokens.filter((t) => t.kind === 'string');
    expect(strTokens[1].value).toBe('🚀 Rocket Labs');
  });
});
