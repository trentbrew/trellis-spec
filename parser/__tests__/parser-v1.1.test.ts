import { describe, it, expect } from 'vitest'
import { parseV11 } from '../parser-v1.1.js'
import { parse } from '../parser.js'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const examplesDir = resolve(__dirname, '../../examples')

function readExample(name: string): string {
  return readFileSync(resolve(examplesDir, name), 'utf-8')
}

describe('v1.1 parser', () => {
  // ── Block headers ──────────────────────────────────────────────────────

  it('parses a block with attributes', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"
  role  "Project Manager"
  rate  95
`)
    expect(result.errors).toEqual([])
    expect(result.facts).toEqual([
      { e: 'person:sarah', a: 'name', v: 'Sarah Chen' },
      { e: 'person:sarah', a: 'role', v: 'Project Manager' },
      { e: 'person:sarah', a: 'rate', v: 95 },
    ])
  })

  it('parses a block with links', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"
  (worksFor  org:acme)
`)
    expect(result.errors).toEqual([])
    expect(result.facts).toEqual([{ e: 'person:sarah', a: 'name', v: 'Sarah Chen' }])
    expect(result.links).toEqual([{ e1: 'person:sarah', a: 'worksFor', e2: 'org:acme' }])
  })

  // ── Multi-value attributes ─────────────────────────────────────────────

  it('parses comma-separated multi-values', () => {
    const result = parseV11(`
[person:sarah]
  skills  "React", "TypeScript", "Node.js"
`)
    expect(result.errors).toEqual([])
    expect(result.facts).toEqual([
      { e: 'person:sarah', a: 'skills', v: 'React' },
      { e: 'person:sarah', a: 'skills', v: 'TypeScript' },
      { e: 'person:sarah', a: 'skills', v: 'Node.js' },
    ])
  })

  // ── Arity detection ────────────────────────────────────────────────────

  it('distinguishes block header [1 term] from fact [3 terms]', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"

[org:acme  "type"  "Organization"]
`)
    expect(result.errors).toEqual([])
    // Block produced 1 fact, flat triple produced 1 fact
    expect(result.facts.length).toBe(2)
    expect(result.facts[0]).toEqual({ e: 'person:sarah', a: 'name', v: 'Sarah Chen' })
    expect(result.facts[1]).toEqual({ e: 'org:acme', a: 'type', v: 'Organization' })
  })

  // ── Multiple blocks ────────────────────────────────────────────────────

  it('parses multiple blocks in sequence', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah Chen"
  role  "PM"

[person:bob]
  name  "Bob Smith"
  role  "Dev"
`)
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(4)
    expect(result.facts[0].e).toBe('person:sarah')
    expect(result.facts[2].e).toBe('person:bob')
  })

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
`)
    expect(result.errors).toEqual([])
    expect(result.namespaces.length).toBe(1)
    expect(result.facts.length).toBe(4)
    expect(result.links.length).toBe(1)
  })

  // ── Block termination ──────────────────────────────────────────────────

  it('terminates block when new block header appears', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah"
[person:bob]
  name  "Bob"
`)
    expect(result.errors).toEqual([])
    expect(result.facts[0]).toEqual({ e: 'person:sarah', a: 'name', v: 'Sarah' })
    expect(result.facts[1]).toEqual({ e: 'person:bob', a: 'name', v: 'Bob' })
  })

  it('terminates block when top-level link appears', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah"
(person:sarah  "worksFor"  org:acme)
`)
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(1)
    expect(result.links.length).toBe(1)
  })

  it('blank lines and comments do not terminate a block', () => {
    const result = parseV11(`
[person:sarah]
  name  "Sarah"

  // Contact info
  email  "sarah@acme.com"
`)
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(2)
    expect(result.facts[0].e).toBe('person:sarah')
    expect(result.facts[1].e).toBe('person:sarah')
  })

  // ── Boolean and number values in blocks ────────────────────────────────

  it('parses boolean and number values in blocks', () => {
    const result = parseV11(`
[proj:test]
  active   true
  blocked  false
  budget   50000
  rate     99.5
`)
    expect(result.errors).toEqual([])
    expect(result.facts).toEqual([
      { e: 'proj:test', a: 'active', v: true },
      { e: 'proj:test', a: 'blocked', v: false },
      { e: 'proj:test', a: 'budget', v: 50000 },
      { e: 'proj:test', a: 'rate', v: 99.5 },
    ])
  })

  // ── Error handling ─────────────────────────────────────────────────────

  it('reports indented line outside a block', () => {
    const result = parseV11('  name  "orphan"')
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('outside of a block')
  })

  it('reports two-term link outside a block', () => {
    const result = parseV11('(worksFor  org:acme)')
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('source entity')
  })

  it('reports attribute with no value', () => {
    const result = parseV11(`
[person:sarah]
  name
`)
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('No value')
  })

  // ── Example files ──────────────────────────────────────────────────────

  it('parses block-syntax.trellis without errors', () => {
    const result = parseV11(readExample('block-syntax.trellis'))
    expect(result.errors).toEqual([])
    expect(result.namespaces.length).toBe(1)
    expect(result.facts.length).toBeGreaterThan(30)
    expect(result.links.length).toBeGreaterThan(20)
  })

  it('v1.0 files parse correctly through v1.1 parser', () => {
    const v10result = parse(readExample('hello-world.trellis'))
    const v11result = parseV11(readExample('hello-world.trellis'))
    expect(v11result.facts).toEqual(v10result.facts)
    expect(v11result.links).toEqual(v10result.links)
  })

  it('block-syntax.trellis produces same entity set as people.trellis + project-graph.trellis', () => {
    const blockResult = parseV11(readExample('block-syntax.trellis'))
    const peopleResult = parse(readExample('people.trellis'))
    const projectResult = parse(readExample('project-graph.trellis'))

    // Block syntax file contains all entities from both flat files
    const blockEntities = new Set(blockResult.facts.map((f) => f.e))
    const flatEntities = new Set([
      ...peopleResult.facts.map((f) => f.e),
      ...projectResult.facts.map((f) => f.e),
    ])

    // Every entity in the flat files should appear in the block file
    for (const entity of flatEntities) {
      expect(blockEntities.has(entity)).toBe(true)
    }
  })
})
