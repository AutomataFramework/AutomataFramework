import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { automataBase } from '../packages/base-figures/src/index.ts'
import { sourceHook } from './source-3d.ts'
import { processModels } from '../packages/tools/src/check-models/bake.ts'
import { contentValue, type Content } from '../packages/core/src/index.ts'

const requested = process.argv[2]
if (!requested) throw Error('Choose a figure to prepare.')
const hook = await sourceHook()
try {
  await prepare(requested)
} finally {
  hook?.deregister()
}

async function prepare(name: string) {
  const cwd = join(import.meta.dirname, '../packages/examples-3d/figure')
  const folder = join(cwd, 'public')
  const read = (path: string) => JSON.parse(readFileSync(join(folder, path), 'utf8'))
  const baker = await import('../packages/3d/src/bake.ts')
  const { nodeFolder } = await import('../packages/tools/src/lib/node-folder.ts')
  const io = {
    cwd,
    files: {
      project: nodeFolder(folder),
      supplied: nodeFolder(join(import.meta.dirname, '../packages/base-figures')),
    },
    say() {},
  }
  const base = automataBase.find((figure) => figure.id === name)
  if (base) {
    const { rig, bake } = read(base.content.path)
    const result = baker.bakeModel(name, await io.files.supplied.read(base.asset.path), { ...bake, names: rig })
    if (!result.ok) throw Error(result.problems[0]!.message)
    return io.files.project.writeWhole(base.splat, result.value)
  }
  const id = name + '-figure'
  const manifest: Content['manifest'] = read('automata.json')
  const entry = manifest.content.find((row) => row.kind === 'figure3D' && row.id === id)
  if (!entry || !manifest.assets.some((row) => row.id === name + '-body'))
    throw Error('Register the mesh and figure before preparing ' + name + '.')
  const { authorGame3D } = await import('../packages/characters/src/authoring/commands.ts')
  const reader = await import('../packages/3d/src/scene.ts')
  const result = await authorGame3D(io, name)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const written = read(entry.path)
  const figure = contentValue(reader.figureKinds.figure3D, written)
  const splat = { ...figure, format: written.format, id: id + '-splat', surface: 'splat' }
  await io.files.project.writeWhole(
    entry.path.replace('.json', '-splat.json'),
    new TextEncoder().encode(JSON.stringify(splat)),
  )
  const problems = processModels(cwd, { manifest, files: { [id]: figure } }, reader, baker, { ...io, id })
  if (problems.length) throw Error(problems[0]!.message)
}
