import { readContent, type ContentProblem } from '@automataframework/core'
import { compose, poseFigure, type Rig } from '@automataframework/3d/scene'
import { figureTriangleLimit } from '@automataframework/world-builder/pictures'
import { baseFigureTemplate, type BaseFigureTemplate, type FaceLandmarks } from '../recipe/template.ts'
import { defaultAppearance } from '../recipe/schema.ts'
import { BoneMapError, readBody3D } from '../base-figure/model.ts'
import { sculptBody3D } from '../body/body.ts'
import { fitting3D } from '../garment-drape/fitting.ts'
import { bakeDigest, findLayerLeaks, readRgba, type LayerLeak } from '@automataframework/3d/bake'
import { figureFile } from '../figure-file/write.ts'
import { fitOutfit3D, outfitLayers3D } from '../outfit/outfit.ts'
import { garmentSupports } from '../garment-contact/worn.ts'
import { fitHair3D } from '../hair/hair-build.ts'

/** Reports measured proportions, layer leaks and validation problems. */
export type TemplateReport = {
  readonly ok: boolean
  readonly layerLeaks: readonly LayerLeak[]
  readonly problems: readonly ContentProblem[]
  readonly measured: { heightCentimetres: number; faceLandmarks: FaceLandmarks; triangles: number }
}

type Model = ReturnType<typeof readBody3D>

function height(positions: Float32Array) {
  let low = Infinity,
    high = -Infinity
  for (let index = 1; index < positions.length; index += 3) {
    low = Math.min(low, positions[index]!)
    high = Math.max(high, positions[index]!)
  }
  return (high - low) * 100
}

function restProblem(rig: Rig) {
  const matrices: number[] = []
  poseFigure(rig, [], compose({ x: 0, y: 0, z: 0 }), matrices)
  // At rest each joint must undo its own inverse bind, up to float32 rounding.
  const index = matrices.findIndex((value, i) => !(Math.abs(value - Number((i % 16) % 5 === 0)) <= 1 / 65536))
  return index < 0 ? undefined : rig.joints[Math.floor(index / 16)]!.name
}

function closedBody({ mesh, rig }: Model) {
  const { positions, indices, joints } = mesh
  // The test shirt runs from pelvis to neck. Match both sides of a UV seam within one millimetre.
  const points = Array.from({ length: positions.length / 3 }, (_, i) => positions.subarray(i * 3, i * 3 + 3))
  const keys = points.map((point) => point.join())
  const edges = new Map<string, [number, number]>()
  const covered = (vertex: number) => /^(pelvis|spine|clavicle|neck)/.test(rig.joints[joints[vertex * 4]!]!.name)
  for (const [i, first] of indices.entries()) {
    const next = indices[i % 3 === 2 ? i - 2 : i + 1]!
    if (!covered(first) && !covered(next)) continue
    const from = keys[first]!,
      to = keys[next]!
    const key = from < to ? from + '/' + to : to + '/' + from
    if (!edges.delete(key)) edges.set(key, [first, next])
  }
  const close = (a: number, b: number) => points[a]!.every((value, i) => Math.abs(value - points[b]![i]!) <= 0.001)
  const seams = [...edges.values()]
  while (seams.length) {
    const [a, b] = seams.pop()!
    const pair = seams.findIndex(([c, d]) => (close(a, c) && close(b, d)) || (close(a, d) && close(b, c)))
    if (pair < 0) return false
    seams.splice(pair, 1)
  }
  return true
}

function insideHead({ mesh, bounds }: Model) {
  const { centre, nose, front, eye, mouth, chin } = mesh.landmarks
  // A file can round measurements to the nearest millimetre.
  return (
    centre >= bounds.left &&
    centre <= bounds.right &&
    front >= bounds.back &&
    front <= bounds.front + 0.5 &&
    eye > 0 &&
    mouth < 0 &&
    chin < mouth &&
    nose + eye <= bounds.top + 0.5 &&
    nose + chin >= bounds.bottom - 0.5
  )
}

let lastDress: { key: string; leaks: readonly LayerLeak[] } | undefined
function dress(template: BaseFigureTemplate, model: Model) {
  const recipe = defaultAppearance(template)
  const body = sculptBody3D(template, recipe.body, model)
  const fitting = fitting3D(body)
  const garment = fitOutfit3D(fitting, recipe.outfit)
  const supports = garmentSupports(body, garment.layers, recipe.outfit)
  const hair = fitHair3D(body, recipe.hair, fitting.figure(), false, supports)
  // Keep rejecting corrupt skin images even without the decorative lash cards.
  if (body.material.texture) readRgba(body.material.texture.bytes)
  for (const [index, layer] of [...garment.layers, hair].entries()) {
    const name = recipe.outfit[index]?.id ?? recipe.hair.id
    if (!layer.positions.length || !layer.positions.every(Number.isFinite))
      throw Error(name + ' does not fit the body.')
    if (layer.joints.length !== (layer.positions.length / 3) * 4 || layer.joints.some((slot) => !body.rig.joints[slot]))
      throw Error(name + ' binds to a missing joint.')
  }
  const layers = outfitLayers3D(body, garment, hair, recipe.outfit, { body: [], garment: [], hair: [], cards: [] })
  return findLayerLeaks(figureFile(body, layers), undefined, { width: 'auto' })
}

/**
 * Checks a template's bindings against model geometry.
 * @param template - Base template to check.
 * @param model - Model bytes containing the referenced geometry.
 */
export async function validateTemplate(template: BaseFigureTemplate, model: Uint8Array): Promise<TemplateReport> {
  let layerLeaks: readonly LayerLeak[] = []
  const measured = {
    heightCentimetres: 0,
    triangles: 0,
    faceLandmarks: { centre: 0, nose: 0, front: 0, eye: 0, mouth: 0, chin: 0 },
  }
  const file = (template?.id ?? 'template') + '.json'
  const checked = readContent(baseFigureTemplate, template, { file })
  if (!checked.ok) return { ok: false, problems: checked.problems, measured, layerLeaks }
  const problems: ContentProblem[] = []
  const issue = (path: string[], message: string, fix: string) => problems.push({ file, path, message, fix })
  try {
    const body = readBody3D(checked.value, model)
    measured.faceLandmarks = body.faceLandmarks
    measured.triangles = body.mesh.indices.length / 3
    measured.heightCentimetres = height(body.mesh.positions)
    const joint = restProblem(body.rig)
    if (joint)
      issue(['model'], joint + ' moves the skin at rest.', 'Export the rest pose with matching inverse bind matrices.')
    if (Math.abs(measured.heightCentimetres - template.defaultHeightCentimetres) > 0.5)
      issue(
        ['defaultHeightCentimetres'],
        'The height differs from the model.',
        'Use the measured height of ' + measured.heightCentimetres.toFixed(1) + ' cm.',
      )
    if (measured.triangles > figureTriangleLimit)
      issue(
        ['model'],
        'The body exceeds the triangle budget.',
        'Reduce the body to ' + figureTriangleLimit + ' triangles or fewer.',
      )
    else if (!closedBody(body))
      issue(['model'], 'The skin under clothing is open.', 'Close holes and weld the body seams.')
    if (!insideHead(body))
      issue(
        ['faceLandmarks'],
        'The landmarks do not fit the head.',
        'Remove faceLandmarks to measure them from the head.',
      )
    if (!problems.length) {
      const key = JSON.stringify([bakeDigest(model), checked.value])
      if (lastDress?.key !== key) lastDress = { key, leaks: dress(checked.value, body) }
      layerLeaks = structuredClone(lastDress.leaks)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Cannot dress this figure.'
    if (error instanceof BoneMapError)
      issue(['boneMap', error.part], message, 'Map each required part to a different joint in the skin.')
    else
      issue(
        ['model'],
        message,
        'Export one skinned humanoid in its rest pose with the joints used by the outfit and hair.',
      )
  }
  return { ok: !problems.length, problems, measured, layerLeaks }
}
