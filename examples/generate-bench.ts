/**
 * Generates bench.trellis — a 10k+ fact file for parser stress testing.
 *
 * Run: npx tsx examples/generate-bench.ts > examples/bench.trellis
 */

const lines: string[] = []

lines.push('// bench.trellis — Covers: Edge cases (very large file, 10k+ facts)')
lines.push('//')
lines.push('// Auto-generated stress test for parser performance benchmarking.')
lines.push(`// Generated: ${new Date().toISOString()}`)
lines.push('//')
lines.push(`// Target: ~10,000 facts + ~2,000 links`)
lines.push('')
lines.push('@namespace bench https://trellis.computer/ns/bench')
lines.push('')

const types = ['Person', 'Task', 'Project', 'Document', 'Event']
const statuses = ['active', 'inactive', 'pending', 'completed', 'archived']
const priorities = ['critical', 'high', 'medium', 'low']
const tags = ['frontend', 'backend', 'design', 'devops', 'testing', 'docs', 'refactor', 'feature', 'bugfix', 'infra']

let factCount = 0
let linkCount = 0

// Generate 1000 entities, each with ~10 facts = ~10,000 facts
for (let i = 0; i < 1000; i++) {
  const typeIdx = i % types.length
  const type = types[typeIdx]
  const prefix = type.toLowerCase().slice(0, 4)
  const id = `${prefix}:entity-${String(i).padStart(4, '0')}:001`

  lines.push(`[${id}  type      "${type}"]`)
  lines.push(`[${id}  name      "${type} #${i}"]`)
  lines.push(`[${id}  status    "${statuses[i % statuses.length]}"]`)
  lines.push(`[${id}  priority  "${priorities[i % priorities.length]}"]`)
  lines.push(`[${id}  score     ${(i * 7) % 100}]`)
  lines.push(`[${id}  rating    ${((i * 3.14) % 5).toFixed(2)}]`)
  lines.push(`[${id}  active    ${i % 3 !== 0}]`)
  lines.push(`[${id}  tags      "${tags[i % tags.length]}"]`)
  lines.push(`[${id}  tags      "${tags[(i + 3) % tags.length]}"]`)
  lines.push(`[${id}  createdAt "${new Date(2024, 0, 1 + (i % 365)).toISOString().slice(0, 10)}"]`)
  factCount += 10

  if (i > 0 && i % 50 === 0) {
    lines.push('')
  }
}

lines.push('')
lines.push('// ── Links ─────────────────────────────────────────────────────────────────')
lines.push('')

// Generate ~2000 links
for (let i = 0; i < 1000; i++) {
  const typeIdx = i % types.length
  const prefix = types[typeIdx].toLowerCase().slice(0, 4)
  const id = `${prefix}:entity-${String(i).padStart(4, '0')}:001`

  // Each entity links to 2 others
  const target1Idx = (i + 1) % 1000
  const target1Type = types[target1Idx % types.length].toLowerCase().slice(0, 4)
  const target1 = `${target1Type}:entity-${String(target1Idx).padStart(4, '0')}:001`

  const target2Idx = (i + 7) % 1000
  const target2Type = types[target2Idx % types.length].toLowerCase().slice(0, 4)
  const target2 = `${target2Type}:entity-${String(target2Idx).padStart(4, '0')}:001`

  lines.push(`(${id}  relatedTo  ${target1})`)
  lines.push(`(${id}  dependsOn  ${target2})`)
  linkCount += 2
}

lines.push('')
lines.push(`// Total: ${factCount} facts, ${linkCount} links`)

process.stdout.write(lines.join('\n') + '\n')
