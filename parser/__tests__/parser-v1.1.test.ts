import { describe, it, expect } from 'vitest';
import { parseV11 } from '../parser-v1.1.js';
import { parse } from '../parser.js';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const examplesDir = resolve(__dirname, '../../examples');

function readExample(name: string): string {
  return readFileSync(resolve(examplesDir, name), 'utf-8');
}

describe('v1.1 parser', () => {
  // ── Block headers ──────────────────────────────────────────────────────

  it('parses a block with attributes', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"
  role  "Project Manager"
  rate  95
`);
    expect(result.errors).toEqual([]);
    expect(result.facts).toEqual([
      { e: 'person:sarah', a: 'name', v: 'Sarah Chen' },
      { e: 'person:sarah', a: 'role', v: 'Project Manager' },
      { e: 'person:sarah', a: 'rate', v: 95 },
    ]);
  });

  it('parses a block with links', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"
  (worksFor  org:acme)
`);
    expect(result.errors).toEqual([]);
    expect(result.facts).toEqual([
      { e: 'person:sarah', a: 'name', v: 'Sarah Chen' },
    ]);
    expect(result.links).toEqual([
      { e1: 'person:sarah', a: 'worksFor', e2: 'org:acme' },
    ]);
  });

  // ── Multi-value attributes ─────────────────────────────────────────────

  it('parses comma-separated multi-values', () => {
    const result = parseV11(`
[person:sarah]
  skills  "React", "TypeScript", "Node.js"
`);
    expect(result.errors).toEqual([]);
    expect(result.facts).toEqual([
      { e: 'person:sarah', a: 'skills', v: 'React' },
      { e: 'person:sarah', a: 'skills', v: 'TypeScript' },
      { e: 'person:sarah', a: 'skills', v: 'Node.js' },
    ]);
  });

  // ── Arity detection ────────────────────────────────────────────────────

  it('distinguishes block header [1 term] from fact [3 terms]', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"

[org:acme  "type"  "Organization"]
`);
    expect(result.errors).toEqual([]);
    // Block produced 1 fact, flat triple produced 1 fact
    expect(result.facts.length).toBe(2);
    expect(result.facts[0]).toEqual({
      e: 'person:sarah',
      a: 'name',
      v: 'Sarah Chen',
    });
    expect(result.facts[1]).toEqual({
      e: 'org:acme',
      a: 'type',
      v: 'Organization',
    });
  });

  // ── Multiple blocks ────────────────────────────────────────────────────

  it('parses multiple blocks in sequence', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"
  role  "PM"

[person:bob]
  name  "Bob Smith"
  role  "Dev"
`);
    expect(result.errors).toEqual([]);
    expect(result.facts.length).toBe(4);
    expect(result.facts[0].e).toBe('person:sarah');
    expect(result.facts[2].e).toBe('person:bob');
  });

  // ── Mixed mode ─────────────────────────────────────────────────────────

  it('handles mixed blocks and flat triples', () => {
    const result = parseV11(`
@namespace entities https://trellis.computer/ns/entities

[person:sarah]
  name  "Sarah Chen"
  role  "PM"

[org:acme  "type"  "Organization"]
[org:acme  "name"  "Acme Corp"]

(person:sarah  "worksFor"  org:acme)
`);
    expect(result.errors).toEqual([]);
    expect(result.namespaces.length).toBe(1);
    expect(result.facts.length).toBe(4);
    expect(result.links.length).toBe(1);
  });

  // ── Block termination ──────────────────────────────────────────────────

  it('terminates block when new block header appears', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah"
[person:bob]
  name  "Bob"
`);
    expect(result.errors).toEqual([]);
    expect(result.facts[0]).toEqual({
      e: 'person:sarah',
      a: 'name',
      v: 'Sarah',
    });
    expect(result.facts[1]).toEqual({ e: 'person:bob', a: 'name', v: 'Bob' });
  });

  it('terminates block when top-level link appears', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah"
(person:sarah  "worksFor"  org:acme)
`);
    expect(result.errors).toEqual([]);
    expect(result.facts.length).toBe(1);
    expect(result.links.length).toBe(1);
  });

  it('blank lines and comments do not terminate a block', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah"

  // Contact info
  email  "sarah@acme.com"
`);
    expect(result.errors).toEqual([]);
    expect(result.facts.length).toBe(2);
    expect(result.facts[0].e).toBe('person:sarah');
    expect(result.facts[1].e).toBe('person:sarah');
  });

  // ── Boolean and number values in blocks ────────────────────────────────

  it('parses boolean and number values in blocks', () => {
    const result = parseV11(`
[proj:test]
  active   true
  blocked  false
  budget   50000
  rate     99.5
`);
    expect(result.errors).toEqual([]);
    expect(result.facts).toEqual([
      { e: 'proj:test', a: 'active', v: true },
      { e: 'proj:test', a: 'blocked', v: false },
      { e: 'proj:test', a: 'budget', v: 50000 },
      { e: 'proj:test', a: 'rate', v: 99.5 },
    ]);
  });

  // ── Error handling ─────────────────────────────────────────────────────

  it('reports indented line outside a block', () => {
    const result = parseV11('  name  "orphan"');
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].message).toContain('outside of a block');
  });

  it('reports two-term link outside a block', () => {
    const result = parseV11('(worksFor  org:acme)');
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].message).toContain('source entity');
  });

  it('reports attribute with no value', () => {
    const result = parseV11(`
[person:sarah]
  name
`);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].message).toContain('No value');
  });

  // ── Null values in blocks ─────────────────────────────────────────────

  it('parses null values in blocks', () => {
    const result = parseV11(`
[person:sarah]
  completedDate  null
  active         true
`);
    expect(result.errors).toEqual([]);
    expect(result.facts[0]).toEqual({
      e: 'person:sarah',
      a: 'completedDate',
      v: null,
    });
    expect(result.facts[1]).toEqual({
      e: 'person:sarah',
      a: 'active',
      v: true,
    });
  });

  // ── @schema and @import with blocks ────────────────────────────────────

  it('handles @schema and @import in v1.1 files', () => {
    const result = parseV11(`
@namespace entities https://trellis.computer/ns/entities
@schema https://trellis.computer/schemas/contacts.trellis
@import ./people.trellis

[person:sarah]
  name  "Sarah Chen"
`);
    expect(result.errors).toEqual([]);
    expect(result.schemas.length).toBe(1);
    expect(result.imports.length).toBe(1);
    expect(result.facts.length).toBe(1);
  });

  // ── Example files ──────────────────────────────────────────────────────

  it('parses contacts.trellis without errors', () => {
    const result = parseV11(readExample('contacts.trellis'));
    expect(result.errors).toEqual([]);
    expect(result.namespaces.length).toBe(1);
    expect(result.schemas.length).toBe(1);
    // 4 people + 2 orgs, each with many attrs including null values
    expect(result.facts.length).toBeGreaterThan(40);
    // worksFor(4) + primaryContact(2) + mentors(3) + clientOf(1)
    expect(result.links.length).toBe(10);
    // Check null values are present
    const nullFacts = result.facts.filter((f) => f.v === null);
    expect(nullFacts.length).toBeGreaterThan(0);
  });

  it('parses tasks.trellis without errors', () => {
    const result = parseV11(readExample('tasks.trellis'));
    expect(result.errors).toEqual([]);
    expect(result.imports.length).toBe(1);
    // Project + milestones + tasks + events
    expect(result.facts.length).toBeGreaterThan(60);
    // Many links: client, lead, member, project, milestone, assignee, attendee, blockedBy
    expect(result.links.length).toBeGreaterThan(25);
  });

  it('parses agent-trace.trellis without errors', () => {
    const result = parseV11(readExample('agent-trace.trellis'));
    expect(result.errors).toEqual([]);
    expect(result.namespaces.length).toBe(1);
    // Agent + session + 6 decisions + 3 memories + 2 alternatives
    expect(result.facts.length).toBeGreaterThan(60);
    expect(result.links.length).toBeGreaterThan(15);
    // Session endedAt is null
    const nullFacts = result.facts.filter((f) => f.v === null);
    expect(nullFacts.length).toBeGreaterThan(0);
  });

  it('parses schema.trellis without errors', () => {
    const result = parseV11(readExample('schema.trellis'));
    expect(result.errors).toEqual([]);
    expect(result.namespaces.length).toBe(1);
    // 5 types + many properties + link definitions
    expect(result.facts.length).toBeGreaterThan(50);
    // appliesTo, sourceType, targetType links
    expect(result.links.length).toBeGreaterThan(15);
  });

  it('parses unicode.trellis without errors', () => {
    const result = parseV11(readExample('unicode.trellis'));
    expect(result.errors).toEqual([]);
    // CJK, Arabic, Hebrew, Latin, Cyrillic, emoji entities
    expect(result.facts.length).toBeGreaterThan(40);
    expect(result.links.length).toBeGreaterThan(5);
    // Verify specific unicode content
    const tanaka = result.facts.find(
      (f) => f.e === 'person:tanaka' && f.a === 'name',
    );
    expect(tanaka).toBeDefined();
    expect(tanaka!.v).toBe('田中太郎');
  });

  it('v1.0 files parse correctly through v1.1 parser', () => {
    const v10result = parse(readExample('hello.trellis'));
    const v11result = parseV11(readExample('hello.trellis'));
    expect(v11result.facts).toEqual(v10result.facts);
    expect(v11result.links).toEqual(v10result.links);
  });
});
