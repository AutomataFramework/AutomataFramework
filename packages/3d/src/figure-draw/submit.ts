import { previewPose } from './preview.ts'
import { type Shading, type Entity, type Renderer, type SimulationHost } from '@automataframework/core'
import { matrixAt } from '../motion/motion.ts'
import { pose3D } from '../rig/pose.ts'
import { layerMask3D } from '../draw/layers.ts'
import { own3D } from '../geometry/lifetime.ts'
import { boneRows3D } from '../geometry/rows.ts'
import { commands3D, queueFigure3D } from '../draw/commands.ts'
import type { PreparedFigure3D } from './prepare.ts'

const key = Symbol('figure draws')
export function draws(own: SimulationHost) {
  const host = own as SimulationHost & { [key]?: Map<string, PreparedFigure3D> }
  return (host[key] ??= new Map<string, PreparedFigure3D>())
}

export type FigurePose3D = Entity | { root?: readonly number[]; matrices: readonly number[] }
export type Colour3D = string
export type FigureOptions3D = {
  bark?: boolean
  owner?: number
  shading?: Shading
  material?: string
  instanceUniforms?: import('../geometry/batches.ts').InstanceUniforms3D
  colour?: Colour3D
  layerMask?: number
  tag?: object
}
type Pose = Exclude<FigurePose3D, Entity>
const readPose = (source: FigurePose3D) => (typeof source === 'number' ? source.get(pose3D) : source)
function copyPose(source: FigurePose3D) {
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
  console.warn('Give drawFigure3D(renderer, "' + figure + '", pose, { owner }) a different owner for each copy.')
}

export function drawFigure3D(renderer: Renderer, figure: string, source: FigurePose3D, options: FigureOptions3D = {}) {
  const pose = readPose(source)
  if (!pose) throw Error('Give the figure a pose3D before drawing.')
  const drawing = renderer.shared(commands3D)
  const prepared = draws(drawing.own).get(figure)
  if (!prepared) throw new Error(`List ${figure} as a figure3D file in automata.json.`)
  const { parts, order } = prepared
  const { owner, material, colour = '#ffffff', layerMask = prepared.layerMask, tag } = options
  const mask = layerMask3D(layerMask)
  const entity = typeof source === 'number'
  const identity = entity ? source : figure + ':' + (owner ?? 'anonymous')
  const from = renderer.previous(source, copyPose, identity, entity ? 'live' : 'frame')
  const shown =
    ((import.meta as { env?: { DEV?: boolean } }).env?.DEV ? previewPose(renderer, figure, source) : undefined) ??
    blendPose(from, pose, renderer.tickProgress)
  const joints = own3D(prepared.lifetime, boneRows3D(order, shown.matrices))
  const root = rootOf(shown)
  if (!entity && owner === undefined) {
    anonymousPose(renderer, figure, () => {
      boneRows3D(order, pose.matrices, joints)
      Object.assign(root, rootOf(pose))
    })
  }
  queueFigure3D(
    renderer,
    { parts, root, data: { figure, joints, layerMask: mask, tag } },
    {
      ...(material && { material }),
      ...(options.shading && { shading: options.shading }),
      ...(options.instanceUniforms && { instanceUniforms: options.instanceUniforms }),
      position3D: { x: 0, y: 0, z: 0 },
      color: colour,
      bark: options.bark ?? false,
      ...(owner !== undefined && { owner }),
    },
  )
}

const textureKey = (source: object) =>
  'offsets' in source && source.offsets instanceof Float32Array ? source.offsets : source
/** Each layer has its own attributes but shares one offset texture per actor. */
export function figureTextureCache3D<Texture>() {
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
