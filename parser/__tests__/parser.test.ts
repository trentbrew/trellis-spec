import { describe, it, expect } from 'vitest'
import { parse } from '../parser.js'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const examplesDir = resolve(__dirname, '../../examples')

function readExample(name: string): string {
  return readFileSync(resolve(examplesDir, name), 'utf-8')
}

describe('v1.0 parser', () => {
  // ── Basic parsing ──────────────────────────────────────────────────────

  it('parses a single fact', () => {
    const result = parse('[person:sarah  "name"  "Sarah Chen"]')
    expect(result.errors).toEqual([])
    expect(result.facts).toEqual([{ e: 'person:sarah', a: 'name', v: 'Sarah Chen' }])
    expect(result.links).toEqual([])
  })

  it('parses a single link', () => {
    const result = parse('(person:sarah  "worksFor"  org:acme)')
    expect(result.errors).toEqual([])
    expect(result.links).toEqual([{ e1: 'person:sarah', a: 'worksFor', e2: 'org:acme' }])
    expect(result.facts).toEqual([])
  })

  it('parses a namespace declaration', () => {
    const result = parse('@namespace entities https://trellis.computer/ns/entities')
    expect(result.errors).toEqual([])
    expect(result.namespaces).toEqual([{ prefix: 'entities', iri: 'https://trellis.computer/ns/entities' }])
  })

  it('ignores comments', () => {
    const result = parse(`// This is a comment
[person:sarah  "name"  "Sarah Chen"]
// Another comment`)
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(1)
  })

  it('ignores blank lines', () => {
    const result = parse(`
[person:sarah  "name"  "Sarah"]

[person:sarah  "role"  "PM"]

`)
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(2)
  })

  // ── Value types ────────────────────────────────────────────────────────

  it('parses number values', () => {
    const result = parse('[person:sarah  "rate"  95]')
    expect(result.facts[0].v).toBe(95)
    expect(typeof result.facts[0].v).toBe('number')
  })

  it('parses floating-point values', () => {
    const result = parse('[proj:x  "budget"  35000.50]')
    expect(result.facts[0].v).toBe(35000.50)
  })

  it('parses negative number values', () => {
    const result = parse('[acc:test  "balance"  -100]')
    expect(result.facts[0].v).toBe(-100)
  })

  it('parses boolean values', () => {
    const r1 = parse('[proj:x  "active"  true]')
    expect(r1.facts[0].v).toBe(true)

    const r2 = parse('[proj:x  "blocked"  false]')
    expect(r2.facts[0].v).toBe(false)
  })

  it('parses bare word attributes', () => {
    const result = parse('[person:sarah  name  "Sarah Chen"]')
    expect(result.facts[0].a).toBe('name')
  })

  // ── Multi-statement ────────────────────────────────────────────────────

  it('parses multiple facts and links', () => {
    const result = parse(`
[person:sarah  "type"  "Person"]
[person:sarah  "name"  "Sarah Chen"]
[org:acme  "type"  "Organization"]
(person:sarah  "worksFor"  org:acme)
`)
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(3)
    expect(result.links.length).toBe(1)
  })

  it('parses namespace + facts + links together', () => {
    const result = parse(`
@namespace entities https://trellis.computer/ns/entities

[person:sarah  "name"  "Sarah Chen"]
(person:sarah  "worksFor"  org:acme)
`)
    expect(result.errors).toEqual([])
    expect(result.namespaces.length).toBe(1)
    expect(result.facts.length).toBe(1)
    expect(result.links.length).toBe(1)
  })

  // ── Error handling ─────────────────────────────────────────────────────

  it('reports missing closing bracket', () => {
    const result = parse('[person:sarah  "name"  "Sarah"')
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('Missing closing bracket')
  })

  it('reports missing closing paren', () => {
    const result = parse('(person:sarah  "worksFor"  org:acme')
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('Missing closing paren')
  })

  it('reports wrong number of terms in brackets', () => {
    const result = parse('[person:sarah  "name"]')
    expect(result.errors.length).toBe(1)
    expect(result.errors[0].message).toContain('Expected 1 or 3 terms')
  })

  it('collects errors without stopping', () => {
    const result = parse(`
[person:sarah  "name"  "Sarah Chen"]
[broken  line
[person:bob  "name"  "Bob"]
`)
    expect(result.facts.length).toBe(2)
    expect(result.errors.length).toBe(1)
  })

  // ── Example files ──────────────────────────────────────────────────────

  it('parses hello-world.trellis', () => {
    const result = parse(readExample('hello-world.trellis'))
    expect(result.errors).toEqual([])
    expect(result.facts.length).toBe(1)
    expect(result.facts[0]).toEqual({ e: 'person:sarah', a: 'name', v: 'Sarah Chen' })
  })

  it('parses people.trellis', () => {
    const result = parse(readExample('people.trellis'))
    expect(result.errors).toEqual([])
    expect(result.namespaces.length).toBe(1)
    // 4 people with multiple attrs + 2 orgs with multiple attrs
    expect(result.facts.length).toBeGreaterThan(30)
    // worksFor links (4) + primaryContact links (2)
    expect(result.links.length).toBe(6)
  })

  it('parses project-graph.trellis', () => {
    const result = parse(readExample('project-graph.trellis'))
    expect(result.errors).toEqual([])
    expect(result.namespaces.length).toBe(1)
    // Project + milestones + tasks
    expect(result.facts.length).toBeGreaterThan(50)
    // Lots of links: client, lead, assignee, project, milestone
    expect(result.links.length).toBeGreaterThan(20)
  })

  it('all facts have valid structure', () => {
    const result = parse(readExample('people.trellis'))
    for (const fact of result.facts) {
      expect(typeof fact.e).toBe('string')
      expect(fact.e.length).toBeGreaterThan(0)
      expect(typeof fact.a).toBe('string')
      expect(fact.a.length).toBeGreaterThan(0)
      expect(['string', 'number', 'boolean']).toContain(typeof fact.v)
    }
  })

  it('all links have valid structure', () => {
    const result = parse(readExample('people.trellis'))
    for (const link of result.links) {
      expect(typeof link.e1).toBe('string')
      expect(link.e1.length).toBeGreaterThan(0)
      expect(typeof link.a).toBe('string')
      expect(link.a.length).toBeGreaterThan(0)
      expect(typeof link.e2).toBe('string')
      expect(link.e2.length).toBeGreaterThan(0)
    }
  })
})
