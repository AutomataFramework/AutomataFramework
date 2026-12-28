import type { ContentFiles, Json, Manifest, ReferenceEdge, ReferenceGraph } from '@automataframework/core'
import type { ToolModule } from '../lib/tool-module.ts'
import { extensionIndex, type Enabled } from './index-source.ts'

function isShader(value: Json | undefined) {
  return value && typeof value === 'object' && 'kind' in value && value.kind === 'shader'
}

// Components, actions and store paths refer to registrations rather than content ids.
function registrationEdges(files: ContentFiles, identities: Set<string>) {
  const edges: ReferenceEdge[] = []
  function visit(file: string, value: Json, path: (string | number)[]) {
    const field = path.at(-1)
    function link(kind: string, id: string) {
      if (identities.has(kind + '/' + id)) edges.push({ file, path, kind, id, found: true })
    }
    if (path.at(-2) === 'components' && typeof field === 'string') link('component', field)
    if (typeof value === 'string') {
      if (field === 'deformer' || path.at(-2) === 'deformers') link('deformer', value)
      if (field === 'source' && isShader(files.get(file))) link('shader', value)
      if (field === 'shows' || field === 'subject' || field === 'of' || path.at(-2) === 'gaps')
        link('state', value.replace(/^game\./, '').split('.')[0]!)
      if (field === 'name' || field === 'action') link('action', value)
      if (field === 'shader' || field === 'effect' || field === 'node' || field === 'flag') link(field, value)
    } else if (Array.isArray(value)) value.forEach((child, index) => visit(file, child, [...path, index]))
    else if (value) for (const [key, child] of Object.entries(value)) visit(file, child, [...path, key])
  }
  for (const [file, value] of files) {
    if (file === 'automata.json' || file.startsWith('extensions/')) continue
    visit(file, value, [])
  }
  return edges
}

export function forTarget(
  target: string,
  manifest: Manifest,
  graph: ReferenceGraph,
  on: Enabled,
  tools: ReadonlyMap<string, ToolModule | undefined>,
  files: ContentFiles = new Map(),
) {
  const kept = new Map(on)
  const removed = new Set<string>()
  const kinds = new Set<string>()
  const prefixes: string[] = []
  const identities = new Set<string>()
  const stripped = new Set<string>()
  const failures: string[] = []
  for (const [key, entry] of on) {
    const { id, offers } = entry
    const policies = new Set([entry.targets?.[target], manifest.extensionTargets?.[target]?.[id]])
    if (policies.has('refuse')) failures.push(id + ' refuses export to ' + target + '. Disable the extension first.')
    if (!policies.has('strip')) continue
    kept.delete(key)
    stripped.add(id)
    identities.add('extension/' + id)
    for (const name of offers.state ?? []) identities.add('state/' + name)
    for (const flag of entry.flags ?? []) identities.add('flag/' + flag.id)
    for (const name of offers.kinds ?? []) kinds.add(name)
    for (const field of ['components', 'effects', 'nodes', 'actions', 'shaders', 'deformers'] as const)
      for (const name of offers[field] ?? []) identities.add(field.slice(0, -1) + '/' + name)
    prefixes.push('extensions/' + id, 'assets/extensions/' + id)
    for (const step of tools.get(key)?.builds ?? [])
      for (const path of step.outputs) if (path.startsWith('public/')) prefixes.push(path.slice(7).replace(/\/$/, ''))
  }
  for (const entry of kept.values())
    for (const need of entry.needs ?? [])
      if (stripped.has(need)) failures.push(entry.id + ' needs stripped extension ' + need + '.')
  const owned = (path: string) => prefixes.some((prefix) => path === prefix || path.startsWith(prefix + '/'))
  for (const [name, path] of Object.entries(manifest.kinds ?? {})) if (kinds.has(name) || owned(path)) removed.add(path)
  for (const row of manifest.content)
    if (kinds.has(row.kind) || owned(row.path)) {
      removed.add(row.path)
      identities.add(row.kind + '/' + row.id)
    }
  const omit = (path: string) => owned(path) || removed.has(path)
  const assetUses = new Set<string>()
  const retainedUses = new Set<string>()
  for (const edge of graph.edges) {
    const uses = omit(edge.file) ? assetUses : retainedUses
    uses.add(edge.kind + '/' + edge.id)
  }
  for (const row of manifest.assets) {
    const name = row.kind + '/' + row.id
    if (owned(row.path)) identities.add(name)
    else if (assetUses.has(name) && !retainedUses.has(name)) removed.add(row.path)
  }
  const edges = stripped.size ? [...graph.edges, ...registrationEdges(files, identities)] : graph.edges
  for (const edge of edges) {
    const name = edge.kind + '/' + edge.id
    if (!omit(edge.file) && (kinds.has(edge.kind) || identities.has(name)))
      failures.push(edge.file + ' at ' + JSON.stringify(edge.path) + ' uses stripped ' + name + '.')
  }
  if (failures.length) throw Error(failures.join('\n'))
  const source = extensionIndex(kept)
  if (!source.ok) throw Error(source.problems[0]!.message)
  const { extensionTargets: _rules, ...output } = manifest
  if (output.extensions)
    output.extensions = output.extensions.filter((key) => !key.startsWith('!') && (!on.has(key) || kept.has(key)))
  output.content = output.content.filter((row) => !omit(row.path))
  output.assets = output.assets.filter((row) => !omit(row.path))
  if (output.kinds) output.kinds = Object.fromEntries(Object.entries(output.kinds).filter(([, path]) => !omit(path)))
  return {
    manifest: output as Json,
    omit,
    index: source.value,
    stripped: [...on.keys()].filter((key) => !kept.has(key)),
  }
}
