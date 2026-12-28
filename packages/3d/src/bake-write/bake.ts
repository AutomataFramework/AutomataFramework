import { mappedParts } from '../check-poses/poses.ts'
import { bakeDigest } from '../bake/sha256.ts'
import type { Problem, Result } from '@automataframework/core'
import { readGlb } from '../models/model.ts'
import { readSkin } from '../models/skins.ts'
import { ModelError } from '../glb/read.ts'
import type { BakeOptions } from '../bake/sample.ts'
import { findLayerLeaks } from '../layer-leaks/find.ts'
import type { LayerLeak } from '../layer-leaks/report.ts'
import { splats } from './splats.ts'
import { writeGlb } from './write.ts'

function settings(
  bytes: Uint8Array,
  { seed, count, density, names, interpolateBindings }: BakeOptions,
  format: number,
) {
  const joints = names.joints
  const rig = {
    names: names.names,
    joints:
      joints &&
      Object.fromEntries(
        Object.keys(joints)
          .toSorted()
          .map((key) => [key, joints[key]]),
      ),
  }
  return {
    format,
    ...(interpolateBindings && { interpolateBindings }),
    source: bakeDigest(bytes),
    seed,
    count,
    density: { face: density.face, hands: density.hands },
    rig,
  }
}
const basename = (file: string) => file.split(/[\\/]/).at(-1)!
/**
 * Bakes a GLB into splat data and reports model problems.
 * @param file - Source path for diagnostics.
 * @param bytes - GLB contents.
 * @param options - Sampling and rig settings.
 */
export function bakeModel(
  file: string,
  bytes: Uint8Array,
  options: BakeOptions,
): Result<Uint8Array> & { readonly layerLeaks?: readonly LayerLeak[]; readonly layerReportError?: string } {
  const result = readGlb(file, bytes)
  if (!result.ok) return result
  const model = result.value
  const fail = (message: string, fix: string): Result<Uint8Array> => ({
    ok: false,
    problems: [{ file, line: 1, message: basename(file) + message, fix }],
  })
  const { count, seed, density } = options
  if (
    !Number.isSafeInteger(seed) ||
    !Number.isInteger(count) ||
    count < 100 ||
    count > 262144 ||
    ![density.face, density.hands].every((value) => value >= 1 && value <= 16)
  )
    return fail(' has invalid bake settings.', 'Use a whole seed, 100 to 262144 points and densities from 1 to 16.')
  const parsed = model.source.nodes.some((node) => node.skin !== undefined) ? readSkin(model, file) : undefined
  if (parsed && !parsed.ok) return parsed
  const skin = parsed?.value
  if (skin && skin.joints.length > 256)
    return fail(' has too many joints for byte indices.', 'Export at most 256 joints.')
  try {
    const data = splats(model, skin, options)
    const value = writeGlb(model, skin, data, (binary) => ({
      ...settings(bytes, options, data.cloth ? 2 : 1),
      points: bakeDigest(binary),
    }))
    // The baker accepts rigs outside the pose reader's limits. A report cannot invalidate their bytes.
    try {
      const layerLeaks = findLayerLeaks(bytes, value, { width: 'auto', boneMap: mappedParts(options.names.joints) })
      return { ok: true, value, layerLeaks }
    } catch (error) {
      return { ok: true, value, layerReportError: error instanceof Error ? error.message : 'Cannot inspect layers.' }
    }
  } catch (error) {
    if (!(error instanceof ModelError)) throw error
    if (error.message.startsWith('has no triangles'))
      return fail(' ' + error.message + '.', 'Export triangles with area.')
    return fail("'s texture " + error.message + '.', 'Save it as a PNG and export again.')
  }
}
function readMark(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const decoder = new TextDecoder()
  const text = (start: number, end: number) => decoder.decode(bytes.subarray(start, end))
  try {
    const end = 20 + data.getUint32(12, true)
    if (
      text(0, 4) !== 'glTF' ||
      data.getUint32(4, true) !== 2 ||
      data.getUint32(8, true) !== bytes.length ||
      text(16, 20) !== 'JSON' ||
      text(end + 4, end + 8) !== 'BIN\0' ||
      data.getUint32(end, true) !== bytes.length - end - 8
    )
      return
    const mark = JSON.parse(text(20, end)).asset.extras.automataBake
    if (mark.points === bakeDigest(bytes.subarray(end + 8))) return mark
  } catch {
    return
  }
}
/**
 * Checks source and baked model data for bake problems.
 * @param file - Source path for diagnostics.
 * @param bytes - Original GLB contents.
 * @param baked - Existing bake if available.
 * @param options - Expected bake settings.
 * @param requireTexture - Whether the source must include a texture.
 */
export function bakeProblems(
  file: string,
  bytes: Uint8Array,
  baked: Uint8Array | undefined,
  options: BakeOptions,
  requireTexture = true,
): Problem[] {
  const model = readGlb(file, bytes)
  if (!model.ok) return model.problems
  const name = basename(file)
  if (requireTexture && model.value.meshes.some((mesh) => !mesh.material.texture))
    return [
      {
        file,
        line: 1,
        message: name + ' has no texture, so its splats would have no colour.',
        fix: 'Export it with its base colour texture.',
      },
    ]
  const path = file.replace(/\.glb$/i, '.splat.glb')
  const problem = (reason: string, fix = 'Run `automata bake`.') => [
    { file: path, line: 1, message: path + ' ' + reason + '.', fix },
  ]
  if (!baked) return problem('is not there')
  const mark = readMark(baked)
  if (!mark)
    return problem('was changed by hand', 'It is a made file: run `automata bake` and change ' + name + ' instead.')
  const bound = model.value.meshes.some(
    ({ attributes }) =>
      attributes['_CLOTH_WEIGHTS'] !== undefined && model.value.accessor(attributes['_CLOTH_WEIGHTS']).some(Boolean),
  )
  if (bound && mark.format === 1) return problem('is a format 1 bake and has no cloth', 'Run `automata bake` again.')
  if (JSON.stringify(mark) !== JSON.stringify({ ...settings(bytes, options, bound ? 2 : 1), points: mark.points }))
    return problem('was baked from an older ' + name + ' or older settings')
  return []
}
