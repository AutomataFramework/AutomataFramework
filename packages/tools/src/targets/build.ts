import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyOverrides, coreKinds, writeContent, type Manifest } from '@automataframework/core'
import { extensionPlugin } from '../extensions/plugin.ts'
import { projectVite } from '../dev/command.ts'
import { nodeFolder } from '../project/node-folder.ts'
import type { ExportProject, ExportTarget } from '../lib/tool-module.ts'
import { exportKind } from '../lib/export-settings.ts'
import { checkRelative } from './limits.ts'
import { fileInfo, writeNotices } from './package.ts'

const authorKinds = new Set(['export', 'testState', 'assetSettings', 'messageNotes', 'editor', 'remote'])
function authorPath(path: string) {
  return (
    path === exportKind.path ||
    /(^|\/)(?:\.automata|tests|editor|remote|assetSettings|asset-settings)(?:\/|$)/i.test(path) ||
    /(^|\/)(?:automata\.sync\.json|(?:remote|editor)\.[cm]?[jt]s)$/i.test(path) ||
    /^content\/assets\/.*\.meta\.json$|^messages\/(?:.*\/)?notes\.json$|\.(?:[cm]?tsx?|map)$/i.test(path)
  )
}

function runtime(project: ExportProject, target: ExportTarget) {
  const source = project.file('automata.json') as Manifest
  const settings = exportKind.schema.safeParse(project.file(exportKind.path)).data
  const tags = [...target.tags, ...(settings?.targets[target.id]?.tags ?? [])]
  const { extensionTargets: _targets, overrides, ...manifest } = applyOverrides(source, tags)
  const removed = new Set(
    [...source.content, ...source.assets].filter((row) => authorKinds.has(row.kind)).map((row) => row.path),
  )
  const keep = (path: string) => !authorPath(path) && !removed.has(path) && !project.extensions?.omit(path)
  manifest.content = manifest.content.filter((row) => keep(row.path))
  manifest.assets = manifest.assets.filter((row) => keep(row.path))
  if (manifest.kinds)
    manifest.kinds = Object.fromEntries(
      Object.entries(manifest.kinds).filter(([name, path]) => !authorKinds.has(name) && keep(path)),
    )
  const remaining = Object.entries(overrides ?? {}).filter(([tag]) => tag !== 'debug' && !tags.includes(tag))
  const output = { ...manifest, ...(remaining.length && { overrides: Object.fromEntries(remaining) }) }
  return { output, keep }
}

export async function buildSite(target: ExportTarget, project: ExportProject, folder: string) {
  const { output, keep } = runtime(project, target)
  const vite = await projectVite(project.folder)
  const selection = project.extensions
  await vite.build({
    plugins: selection ? [extensionPlugin(project.folder, selection.index, selection.stripped)] : [],
    root: project.folder,
    base: './',
    define: { AUTOMATA_EXPORT_BUILD: 'true', AUTOMATA_PLAYTEST: 'false' },
    logLevel: 'silent',
    build: { outDir: folder, emptyOutDir: false, copyPublicDir: false, sourcemap: false },
  })
  const source = nodeFolder(join(project.folder, 'public'))
  const site = nodeFolder(folder)
  for (const { path } of await source.list('')) {
    if (!keep(path) || path === 'automata.json' || path === 'THIRD_PARTY_NOTICES.txt') continue
    if (path === 'index.html') throw Error('Keep index.html in the project root, outside public/.')
    // oxlint-disable-next-line no-await-in-loop -- copy one asset at a time
    await site.writeWhole(path, await source.read(path))
  }
  const attributions = await writeNotices(site, output)
  if (attributions.length) output.attributions = attributions
  else delete output.attributions
  writeFileSync(join(folder, 'automata.json'), writeContent(coreKinds.manifest, output))
  const paths = (await site.list('')).map((file) => file.path).toSorted()
  for (const path of [
    'index.html',
    ...output.content.map((row) => row.path),
    ...output.assets.map((row) => row.path),
    ...Object.values(output.kinds ?? {}),
  ])
    if (!paths.includes(path)) throw Error('The build is missing ' + path + '.')
  const files = paths.map((path) => {
    if (!keep(path)) throw Error('The build contains an author file: ' + path)
    const bytes = readFileSync(join(folder, path))
    if (target.id === 'itch') checkRelative(path, bytes)
    return fileInfo(path, bytes)
  })
  return { folder, files, contentHash: project.contentHash }
}
