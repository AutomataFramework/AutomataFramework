import type { Result } from '@automataframework/core'
import type { Model } from './model.ts'
import type { Splats } from './splats.ts'
import { compose, type Matrix4 } from '../geometry/matrix.ts'
import { float32 } from '../glb/constants.ts'

/** Describes model data needed to read skin bindings. */
export type SkinModel = Model | (Omit<Model, 'meshes'> & { splats: Splats[] })
/** Maps skinned vertices to a joint hierarchy. */
export type Skin = {
  joints: { node: number; name: string; parent: number; inverseBind: Matrix4; ancestors: number[] }[]
  primitives: { joints: number[]; weights: number[]; cloth?: { joints: number[]; weights: number[] } }[]
}

/**
 * Reads a model's skin or reports invalid joint data.
 * @param model - Model to inspect.
 * @param file - Source path for diagnostics.
 */
export function readSkin(model: SkinModel, file: string): Result<Skin> {
  const { source, accessor } = model
  const fail = (reason: string, fix = 'Export the figure with one armature.'): Result<Skin> => ({
    ok: false,
    problems: [{ file, line: 1, message: file + ' ' + reason + '.', fix }],
  })
  const parents = new Map<number, number>()
  for (const [index, node] of source.nodes.entries())
    for (const child of node.children) {
      if (parents.has(child)) return fail('has a node with two parents')
      parents.set(child, index)
    }
  const pending =
    source.scenes[source.scene ?? 0]?.nodes.slice() ??
    Array.from(source.nodes.keys()).filter((index) => !parents.has(index))
  const skins = new Set<number | undefined>()
  while (pending.length) {
    const node = source.nodes[pending.pop()!]!
    pending.push(...node.children)
    if (node.mesh === undefined) continue
    for (const primitive of source.meshes[node.mesh]!.primitives) {
      const selected =
        'meshes' in model
          ? primitive.mode === 4
          : primitive.mode === 0 && Boolean(primitive.extensions?.KHR_gaussian_splatting)
      if (!selected) continue
      skins.add(node.skin)
      if (primitive.attributes.JOINTS_1 !== undefined || primitive.attributes.WEIGHTS_1 !== undefined)
        return fail('uses more than four joints per point', 'Limit each point to four joint weights.')
    }
  }
  if (skins.has(undefined) || !skins.size)
    return fail('has no skin, so the figure cannot move', 'Export it with its armature.')
  if (skins.size !== 1) return fail('uses two different skins')
  const skin = source.skins[[...skins][0]!]!
  const indices = new Map(skin.joints.map((node, index) => [node, index]))
  if (!indices.size || indices.size !== skin.joints.length) return fail('has empty or repeated skin joints')
  const slot = skin.inverseBindMatrices
  const entry = slot === undefined ? undefined : source.accessors[slot]
  if (entry && (entry.type !== 'MAT4' || entry.componentType !== float32 || entry.count < indices.size))
    return fail('has invalid inverse bind matrices')
  const matrices = slot === undefined ? undefined : accessor(slot)
  const joints: Skin['joints'] = []
  for (const [node, index] of indices) {
    const name = source.nodes[node]!.name
    if (typeof name !== 'string' || !name) return fail('has an unnamed joint', 'Give each joint a name.')
    const ancestors: number[] = []
    let parent = parents.get(node)
    while (parent !== undefined && !indices.has(parent)) {
      if (ancestors.length >= source.nodes.length) return fail('has a loop in its joints')
      ancestors.push(parent)
      parent = parents.get(parent)
    }
    const inverseBind = matrices
      ? new Float32Array(matrices.slice(index * 16, index * 16 + 16))
      : compose({ x: 0, y: 0, z: 0 })
    joints.push({ node, name, parent: parent === undefined ? -1 : indices.get(parent)!, ancestors, inverseBind })
  }
  const primitives: Skin['primitives'] = []
  for (const part of 'meshes' in model ? model.meshes : model.splats) {
    const read = (key: string) => {
      if (!('attributes' in part)) return
      const attribute = part.attributes[key]
      return attribute === undefined ? undefined : accessor(attribute)
    }
    const points = 'attributes' in part ? read('JOINTS_0') : part.joints
    const values = 'attributes' in part ? read('WEIGHTS_0') : part.weights
    if (!points || !values) return fail('needs joints and weights for each point')
    if (points.some((index) => index >= indices.size))
      return fail('references a joint outside its skin', 'Assign each point to joints in this skin.')
    const weights = values.slice()
    for (let start = 0; start < weights.length; start += 4) {
      let sum = 0
      for (let offset = 0; offset < 4; offset++) {
        const weight = values[start + offset]!
        if (weight < 0) return fail('has a negative weight', 'Use only nonnegative joint weights.')
        sum += weight
      }
      if (!sum)
        return fail(
          'has a point without valid weights',
          'Give each point at least one positive weight and no negative weights.',
        )
      for (let offset = 0; offset < 4; offset++) weights[start + offset] = values[start + offset]! / sum
    }
    const particles = 'attributes' in part ? read('_CLOTH_PARTICLES') : part.cloth?.joints
    const influences = 'attributes' in part ? read('_CLOTH_WEIGHTS') : part.cloth?.weights
    if (particles || influences) {
      if (
        !particles ||
        !influences ||
        particles.length !== weights.length ||
        influences.length !== weights.length ||
        particles.some((value) => !Number.isInteger(value) || value < 0 || value > 1023) ||
        influences.some((value) => !Number.isFinite(value) || value < 0 || value > 1)
      )
        return fail('has invalid cloth bindings')
      for (let i = 0; i < weights.length; i += 4) {
        const sum = influences[i]! + influences[i + 1]! + influences[i + 2]! + influences[i + 3]!
        if (sum && Math.abs(sum - 1) > 1e-5) return fail('has invalid cloth weights')
      }
    }
    const cloth = particles && influences?.some(Boolean) ? { joints: particles, weights: influences } : undefined
    primitives.push({ joints: points.slice(), weights, ...(cloth && { cloth }) })
  }
  return { ok: true, value: { joints, primitives } }
}
