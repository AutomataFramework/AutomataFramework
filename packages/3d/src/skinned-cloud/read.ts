import type { Result } from '@automataframework/core'
import type { FigureCloud } from '../figure-draw/api.ts'
import { cloudSkin, readSplats } from '../models/splats.ts'
import { boneNames } from '../rig/names.ts'
import type { Rig } from '../rig/rig.ts'

/**
 * Decodes skinned KHR_gaussian_splatting points for registerFigure.
 * @param file - Source name for diagnostics.
 * @param bytes - Binary glTF data.
 * @param rig - Destination joints, in draw order.
 */
export function readSkinnedCloud(file: string, bytes: Uint8Array, rig: Rig): Result<readonly FigureCloud[]> {
  const decoded = readSplats(file, bytes)
  const fix = 'Export a glTF 2.0 .glb with KHR_gaussian_splatting, JOINTS_0 and WEIGHTS_0 as VEC4.'
  if (!decoded.ok)
    return {
      ok: false,
      problems: decoded.problems.map((problem) => ({ ...problem, fix, message: problem.message + ' ' + fix })),
    }
  const { source, splats } = decoded.value
  const canonical = boneNames()
  const exact = new Map(rig.joints.map(({ name }, index) => [name, index]))
  const names = new Map(rig.joints.map(({ name }, index) => [canonical(name), index]))
  const clouds: FigureCloud[] = []
  for (const [part, points] of splats.entries()) {
    const fail = (point: number, reason: string): Result<never> => ({
      ok: false,
      problems: [{ file, line: 1, message: `${file} part ${part}, point ${point} ${reason}.`, fix }],
    })
    const { count, joints, weights, rotations, scales, positions, opacity, colours, regions } = points
    if (!joints || !weights) return fail(0, 'needs four joints and weights')
    const skin = cloudSkin.get(points)
    const mapping =
      skin === undefined
        ? undefined
        : source.skins[skin]!.joints.map((node, index) => {
            const name = source.nodes[node]!.name
            return typeof name === 'string' && name ? (exact.get(name) ?? names.get(canonical(name))) : index
          })
    for (let point = 0; point < count; point++) {
      const start = point * 4
      let sum = 0,
        squared = 0
      for (let offset = start; offset < start + 4; offset++) {
        const slot = joints[offset]!
        const joint = mapping ? mapping[slot] : slot
        if (joint === undefined || joint >= rig.joints.length) return fail(point, 'uses unknown joint ' + slot)
        joints[offset] = joint
        const weight = weights[offset]!
        if (weight < 0) return fail(point, 'has a negative weight')
        sum += weight
        squared += rotations[offset]! ** 2
      }
      if (Math.abs(sum - 1) > 1 / 255) return fail(point, 'needs weights that sum to one')
      if (!squared) return fail(point, 'has a zero rotation')
      if (scales[point * 3]! <= 0 || scales[point * 3 + 1]! <= 0 || scales[point * 3 + 2]! <= 0)
        return fail(point, 'needs positive scales')
      const magnitude = Math.sqrt(squared)
      for (let offset = start; offset < start + 4; offset++) {
        weights[offset] = weights[offset]! / sum
        rotations[offset] = rotations[offset]! / magnitude
      }
    }
    clouds.push({
      kind: 'cloud',
      ...(points.atlasUV && { atlasUV: points.atlasUV }),
      ...(points.covered && { covered: points.covered }),
      positions: new Float32Array(positions),
      rotations: new Float32Array(rotations),
      scales: new Float32Array(scales),
      opacity: new Float32Array(opacity),
      colors: Uint8Array.from(colours, (channel) => Math.round(channel * 255)),
      joints: new Uint16Array(joints),
      weights: new Float32Array(weights),
      regions: regions ?? new Uint8Array(count),
    })
  }
  return { ok: true, value: clouds }
}
