import type { Registry } from '../content-set/registry.ts'
import type { ContentKind } from '../kinds/kind.ts'
import type { LinkCheck, Path } from '../kinds/extensions.ts'
import type { LoadedManifest } from '../kinds/manifest.ts'
import type { Json } from '../lib/json.ts'
import type { Problem } from '../lib/result.ts'
import { referenceGraph, referenceProblems, viewOf } from './graph.ts'

export type Locations = WeakMap<object, (path: Path) => number>

/** A deferred file is a known target, but its own fields are checked only once it loads. */
export function loadedProblems(
  manifest: LoadedManifest,
  files: Record<string, unknown>,
  registry: Registry,
  locations: Locations,
  links: readonly LinkCheck[],
): Problem[] {
  const values = new Map<string, Json>([['automata.json', manifest as Json]])
  const kinds = new Map<string, ContentKind>()
  for (const { path, id, kind } of manifest.content) {
    const value = files[id] as Json | undefined
    values.set(path, value ?? { kind, id })
    if (value && Object.hasOwn(registry, kind)) kinds.set(kind, registry[kind]!.resolve(1, path))
  }
  const graph = referenceGraph(values, kinds)
  for (const { id, path } of manifest.content) if (!Object.hasOwn(files, id)) values.delete(path)
  const project = viewOf(values, graph)
  const problems = referenceProblems(graph, values)
  for (const { kind, path } of manifest.content) {
    const value = values.get(path)
    if (value) problems.push(...(kinds.get(kind)?.check?.(value, project) ?? []))
  }
  const placed = problems.map(({ file, path, message, fix }) => {
    const lineOf = locations.get(values.get(file) as object)
    const line = lineOf?.(path.map((step) => (typeof step === 'object' ? step.id : step))) ?? 1
    return { file, line, message, fix }
  })
  // Legacy extensions can assume the targets they inspect are present.
  return placed.length ? placed : links.flatMap((link) => link.problems({ manifest, files }))
}
