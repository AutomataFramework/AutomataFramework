import { bakeDigest } from '@automataframework/3d/bake'
import { memoryFolder } from '@automataframework/core'
import { authorGame3D } from '../src/authoring/commands.ts'

export async function authorPair(projectBytes: Record<string, Uint8Array>, suppliedBytes: Record<string, Uint8Array>) {
  const project = memoryFolder(projectBytes)
  const files = { project, supplied: memoryFolder(suppliedBytes) }
  const lines: string[] = []
  const result = await authorGame3D({ files, say: (line) => lines.push(line) })
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const outputs = await project.list('built')
  const hashes = await Promise.all(
    outputs.map(async ({ path }) => [path.slice('built/'.length), bakeDigest(await project.read(path))]),
  )
  return { lines, hashes: Object.fromEntries(hashes) }
}
