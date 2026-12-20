import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import type { Model3D, Skin3D } from '@automataframework/3d/scene'
import { scene, restHeight, bakeProblems3D } from './base-figure/figure.ts'
import { checkTextures } from './base-figure/textures.ts'

const { readGlb3D, readSkin3D, readRig3D, boneNames3D, humanoidBoneNames3D } = scene

function report(message: string) {
  console.error(message)
  process.exitCode = 1
}

function checkSkin(model: Model3D, skin: Skin3D, file: string) {
  const { joints, primitives } = skin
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
  if (joints.length !== 63) return
  const rig = readRig3D(model, file, boneNames3D('own'))
  if (!rig.ok) return report(rig.problems[0]!.message)
  const height = restHeight(model, skin, rig.value)
  // Allow the same float32 rounding as the rest-pose vertex check at either endpoint.
  if (!(height >= 1.2 - 1 / 65536 && height <= 2.2 + 1 / 65536))
    report('The figure must stand between 1.2 and 2.2 metres in its rest pose.')
}

function checkMetadata(bytes: Buffer, model: Model3D) {
  let marked = false
  const fields = new Set<string>()
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)), (key, value) => {
    if (['extras', 'copyright', 'generator'].includes(key)) fields.add(key)
    if (
      key === 'name' &&
      typeof value === 'string' &&
      /generator|generated|(?:text|image)[ _-]?to[ _-]?3d|studio/i.test(value)
    )
      marked = true
    return value
  })
  if (marked) report('Replace the generator mark in a name with its role.')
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
  if (result.value.source.images.some((image) => image.mimeType !== 'image/png'))
    return report('Save every figure texture as a PNG before checking it.')
  const skin = readSkin3D(result.value, name)
  if (skin.ok) checkSkin(result.value, skin.value, name)
  else report(skin.problems[0]!.message)
  checkMetadata(bytes, result.value)
  checkTextures(result.value, report)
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
