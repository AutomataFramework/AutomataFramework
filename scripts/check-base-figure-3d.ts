import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Model3D, Skin3D } from '@automataframework/3d/scene'

const hook = registerHooks({
  resolve(name, context, next) {
    // Mirror the workspace aliases for plain Node before the first package build.
    if (name === '@automataframework/3d/scene' || name === '@automataframework/3d/bake')
      return next(new URL('../packages/3d/src/' + name.split('/').at(-1) + '.ts', import.meta.url).href, context)
    if (name === '@automataframework/core')
      return next(new URL('../packages/core/src/index.ts', import.meta.url).href, context)
    return next(name, context)
  },
})
const { readGlb3D, readSkin3D, boneNames3D, humanoidBoneNames3D } = await import('@automataframework/3d/scene')
const { bakeProblems3D } = await import('@automataframework/3d/bake')
hook.deregister()

function report(message: string) {
  console.error(message)
  process.exitCode = 1
}

function checkSkin({ joints, primitives }: Skin3D) {
  if (joints.length !== 63) report('The figure has ' + joints.length + ' joints and needs exactly 63.')
  const weighted = new Set<number>()
  for (const part of primitives)
    part.joints.forEach((joint, index) => {
      if (part.weights[index]! > 0) weighted.add(joint)
    })
  const unused = joints.filter((_, index) => !weighted.has(index))
  if (unused.length) report('No point weighs ' + unused.map((joint) => joint.name).join(', ') + '.')
  const resolve = boneNames3D()
  const names = new Set(joints.map((joint) => resolve(joint.name)))
  const missing = [...new Set(Object.values(humanoidBoneNames3D))].filter((name) => !names.has(name))
  if (missing.length) report('The figure lacks these landmarks: ' + missing.join(', ') + '.')
}

function checkMetadata(bytes: Buffer, model: Model3D) {
  const fields = new Set<string>()
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)), (key, value) => {
    if (['extras', 'copyright', 'generator'].includes(key)) fields.add(key)
    return value
  })
  for (const key of fields) report('The figure contains ' + key + ' metadata.')
  const { source, meshes } = model
  const used = new Set(source.skins.flatMap((skin) => skin.joints))
  const parents = new Map<number, number>()
  for (const [index, node] of source.nodes.entries()) for (const child of node.children) parents.set(child, index)
  const pending = source.scenes[source.scene ?? 0]?.nodes.slice() ?? [...source.nodes.keys()]
  while (pending.length) {
    const index = pending.pop()!
    const node = source.nodes[index]!
    if (node.mesh !== undefined) used.add(index)
    pending.push(...node.children)
  }
  for (const index of used) if (parents.has(index)) used.add(parents.get(index)!)
  if (used.size !== source.nodes.length) report('The figure contains unused nodes.')
  const images = new Set(
    meshes.flatMap(({ material }) => (material.texture ? [source.textures[material.texture.index]!.source] : [])),
  )
  if (images.size !== source.images.length) report('The figure contains unused images.')
  const views = new Set(source.accessors.map((accessor) => accessor.bufferView))
  for (const index of images) views.add(source.images[index]!.bufferView!)
  if (document.buffers.length !== 1 || views.size !== source.bufferViews.length)
    report('The figure contains unused buffer data.')
}

function check(file: string) {
  if (!file || !file.toLowerCase().endsWith('.glb')) throw new Error('Give a figure GLB.')
  const bytes = readFileSync(file)
  const name = basename(file)
  const result = readGlb3D(name, bytes)
  if (!result.ok) {
    if (bytes.length >= 20 && bytes.toString('ascii', 0, 4) === 'glTF') {
      const document = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
      if (document.buffers?.length > 1 && document.bufferViews?.every((view: { buffer: number }) => view.buffer === 0))
        return report('The figure contains unused buffers.')
    }
    return report(result.problems[0]!.message)
  }
  const skin = readSkin3D(result.value, name)
  if (skin.ok) checkSkin(skin.value)
  else report(skin.problems[0]!.message)
  checkMetadata(bytes, result.value)
  const inspect = spawnSync(
    process.execPath,
    [fileURLToPath(new URL('./prepare-base-figure-3d.ts', import.meta.url)), '--inspect-textures'],
    { input: bytes, encoding: 'utf8' },
  )
  if (inspect.status !== 0) report(inspect.stderr.trim() || 'The figure texture could not be read.')
  for (const message of inspect.stdout.trim().split('\n')) if (message) report(message)
  const path = file.replace(/\.glb$/i, '.splat.glb')
  const baked = existsSync(path) ? readFileSync(path) : undefined
  for (const problem of bakeProblems3D(name, bytes, baked, {
    seed: 1,
    count: 20000,
    density: { face: 4, hands: 3 },
    names: { names: 'humanoid' },
  }))
    report(problem.message)
}

try {
  check(process.argv[2]!)
} catch (error) {
  report(error instanceof Error ? error.message : String(error))
}
