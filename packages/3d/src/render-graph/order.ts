import { ordered } from '@automataframework/core'
import type { RenderNode3D } from './types.ts'

export function orderedNodes(nodes: readonly RenderNode3D[]) {
  const writers = new Map<string, string[]>()
  for (const node of nodes)
    for (const name of node.writes) {
      const names = writers.get(name) ?? []
      names.push(node.name)
      writers.set(name, names)
    }
  const steps = nodes.map((node) => ({
    node,
    name: node.name,
    before: node.before ?? [],
    after: new Set(node.after),
  }))
  for (const step of steps)
    for (const later of step.before) steps.find((other) => other.name === later)?.after.add(step.name)

  function sort() {
    const sorted = ordered(
      '3D render graph',
      steps.map(({ node, name, before, after }) => ({ node, name, before, after: [...after] })),
    )
    const earlier = new Map<string, Set<string>>()
    for (const { name, after } of sorted) {
      const ancestors = new Set(after)
      for (const parent of after) for (const other of earlier.get(parent)!) ancestors.add(other)
      earlier.set(name, ancestors)
    }
    return { sorted, earlier }
  }

  const users = steps
    .filter((step) => step.node.stencil)
    .toSorted((a, b) => (a.node.stencil?.order ?? 0) - (b.node.stencil?.order ?? 0))
  for (const [index, step] of users.entries()) {
    const previous = users[index - 1]
    if (previous) step.after.add(previous.name)
    for (const other of steps)
      if (!other.node.stencil && other.node.writes.includes('depth')) step.after.add(other.name)
  }
  const explicit = sort().earlier
  for (const step of steps) {
    for (const name of step.node.reads) {
      const sources = writers.get(name) ?? []
      if (sources.includes(step.name)) continue
      for (const source of sources) if (!explicit.get(source)!.has(step.name)) step.after.add(source)
    }
  }
  const { sorted, earlier } = sort()
  for (const [picture, names] of writers)
    for (const [index, name] of names.entries()) {
      for (const other of names.slice(index + 1)) {
        if (!earlier.get(name)!.has(other) && !earlier.get(other)!.has(name))
          throw Error(`"${name}" and "${other}" both write "${picture}". Order the writers with before or after.`)
      }
    }
  return sorted.map((step) => step.node)
}
