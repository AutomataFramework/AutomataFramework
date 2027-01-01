import { selectedParts } from './selection.ts'
import { registry3D } from './api.ts'
import { actors } from './view-mask/actors.ts'
import { stepSecondary, type ClothCollider } from './deform/secondary.ts'
import { deformFigure } from './deform/deformers.ts'
import { splatRoot } from './splats/rows.ts'
import { previewPose } from './preview.ts'
import type { Shading, Entity, Renderer } from '@automataframework/core'
import { matrixAt } from '../motion/motion.ts'
import { pose as poseComponent } from '../rig/pose.ts'
import { cardOwner } from './parts/cards.ts'
import { layerMask3D } from './parts/layers.ts'
import { own as sceneOwn } from '../geometry/lifetime.ts'
import { boneRows } from '../geometry/rows.ts'
import { commands3D, queueFigure3D } from '../draw/commands.ts'

import { draws, type Colour, wearLayers } from './overlays/overlays.ts'
export { draws, type Colour }

/** Supplies a pose from an entity or explicit joint and root transforms. */
export type FigurePose = Entity | { root?: readonly number[]; matrices: readonly number[] }
/** Overrides material, shading and ownership for a figure. */
export type FigureOptions = {
  /** Draw only these region bits as a loose copy, independent of the attached surface. */
  looseRegions?: Uint32Array
  /** Apply joint corrections. Defaults on with morph targets or registered deformers. */
  flexion?: boolean
  /** Drawing-space collision surfaces for this copy. */
  colliders?: readonly ClothCollider[]
  /** Named position-delta weights, at most eight nonzero per draw. */
  morphs?: Readonly<Record<string, number>>
  bark?: boolean
  owner?: number
  /** Scene sorting layer for late parts. */
  sortingLayer?: string
  shading?: Shading
  material?: string
  instanceUniforms?: import('../geometry/batches.ts').InstanceUniforms
  colour?: Colour
  layerMask?: number
  tag?: object
}
type Pose = Exclude<FigurePose, Entity>
const readPose = (source: FigurePose) => (typeof source === 'number' ? source.get(poseComponent) : source)
function copyPose(source: FigurePose) {
  const pose = readPose(source)
  if (!pose) return
  return { matrices: new Float32Array(pose.matrices), root: new Float32Array(pose.root ?? pose.matrices.slice(0, 16)) }
}

function blendPose(from: ReturnType<typeof copyPose>, pose: Pose, share: number): Pose {
  if (!from || share === 1 || from.matrices.length !== pose.matrices.length) return pose
  const matrices = new Float32Array(pose.matrices)
  for (let offset = 0; offset < matrices.length; offset += 16) {
    const joint = matrices.subarray(offset, offset + 16)
    joint.set(matrixAt(from.matrices.subarray(offset, offset + 16), joint, share))
  }
  const root = pose.root ? matrixAt(from.root, new Float32Array(pose.root), share) : matrices.subarray(0, 16)
  return { matrices: Array.from(matrices), root: Array.from(root) }
}

function rootOf(pose: Pose) {
  const matrix = pose.root ?? pose.matrices
  return { x: matrix[12]!, y: matrix[13]!, z: matrix[14]! }
}

// A second anonymous call invalidates the first before either reaches the draw schedule.
function anonymousPose(renderer: Renderer, figure: string, restore: () => void) {
  const { anonymous, warned } = renderer.shared(commands3D)
  const first = anonymous.get(figure)
  if (!first) {
    anonymous.set(figure, restore)
    return
  }
  first()
  if (!renderer.development || warned.has(figure)) return
  warned.add(figure)
  console.warn('Give drawFigure(renderer, "' + figure + '", pose, { owner }) a different owner for each copy.')
}

/** Draw a loaded figure in its current pose.
 * @param renderer - Current frame renderer.
 * @param figure - Figure id in the manifest.
 * @param source - Posed entity or pose data.
 * @param options - Material and visibility overrides, with a stable owner for each copy.
 * @example `drawFigure(renderer, 'guide', guide, { owner: 42 })`
 */
export function drawFigure(renderer: Renderer, figure: string, source: FigurePose, options: FigureOptions = {}) {
  const pose = readPose(source)
  if (!pose) throw Error('Give the figure a pose3D before drawing.')
  const drawing = renderer.shared(commands3D)
  const prepared = draws(drawing.own).get(figure)
  if (!prepared) throw new Error(`List ${figure} as a figure3D file in automata.json.`)
  const { order } = prepared
  const parts = selectedParts(
    prepared,
    options.looseRegions ?? registry3D(drawing.own).regionMasks?.get(figure),
    !!options.looseRegions,
  )
  const { owner, material, colour = '#ffffff', layerMask = prepared.layerMask, tag } = options
  const mask = wearLayers(parts, layerMask3D(layerMask))
  const entity = typeof source === 'number'
  const identity = entity ? source : figure + ':' + (owner ?? 'anonymous')
  const from = renderer.previous(source, copyPose, identity, entity ? 'live' : 'frame')
  const shown =
    ((import.meta as { env?: { DEV?: boolean } }).env?.DEV ? previewPose(renderer, figure, source) : undefined) ??
    blendPose(from, pose, renderer.tickProgress)
  const joints = sceneOwn(prepared.lifetime, boneRows(order, shown.matrices))
  if (entity || owner !== undefined)
    actors.set(joints, {
      subject: entity ? source : owner!,
      head: order.findIndex((index) => prepared.rig?.joints[index]?.name === 'head'),
    })
  stepSecondary(
    renderer,
    prepared,
    owner ?? (entity ? source : 0),
    joints,
    entity ? source : undefined,
    options.colliders,
  )
  deformFigure(renderer, figure, parts, joints, options.morphs, options.flexion)
  if (pose.root && shown.root) splatRoot.set(joints, shown.root)
  const root = rootOf(shown)
  if (!entity && owner === undefined) {
    anonymousPose(renderer, figure, () => {
      boneRows(order, pose.matrices, joints)
      Object.assign(root, rootOf(pose))
    })
  }
  const layer = options.sortingLayer ? drawing.sortingLayers.indexOf(options.sortingLayer) : 0
  if (layer < 0) throw Error('Unknown sorting layer "' + options.sortingLayer + '".')
  const data = {
    figure,
    joints,
    skeleton: prepared.rig,
    poseRows: joints,
    jointOrder: order,
    layerMask: mask,
    tag,
    [cardOwner]: { root, owner, layer },
  }
  queueFigure3D(
    renderer,
    { parts, root, data },
    {
      ...(material && { material }),
      ...(options.shading && { shading: options.shading }),
      ...(options.instanceUniforms && { instanceUniforms: options.instanceUniforms }),
      position3D: { x: 0, y: 0, z: 0 },
      color: colour,
      sortingLayer: options.sortingLayer,
      bark: options.bark ?? false,
      ...(owner !== undefined && { owner }),
    },
  )
}

const textureKey = (source: object) =>
  'offsets' in source && source.offsets instanceof Float32Array ? source.offsets : source
/** Each layer has its own attributes but shares one offset texture per actor. */
export function figureTextureCache<Texture>() {
  const textures = new WeakMap<object, Texture>()
  const revisions = new WeakMap<object, number>()
  return {
    get: (source: object) => textures.get(textureKey(source)),
    set: (source: object, texture: Texture) => textures.set(textureKey(source), texture),
    changed(source: object) {
      if (!('revision' in source) || typeof source.revision !== 'number') return true
      const id = textureKey(source)
      if (revisions.get(id) === source.revision) return false
      revisions.set(id, source.revision)
      return true
    },
  }
}
