import { type Entity, type Renderer, type Context, partOf } from '@automataframework/core'
import { pose3D } from '../rig/pose.ts'
import { layerMask3D } from '../draw/layers.ts'
import { own3D } from '../geometry/lifetime.ts'
import { boneRows3D } from '../geometry/rows.ts'
import { commands3D, queueFigure3D } from '../draw/commands.ts'
import type { PreparedFigure3D } from './prepare.ts'
export const clothGLSL3D = 'texelFetch(offsets,ivec2(int(particles[i]),0),0).xyz*influence[i]'
export const clothWGSL3D = 'textureLoad(offsets,vec2i(i32(particles[i]),0),0).xyz*influence[i]'

const key = Symbol('figure draws')
export const draws = (into?: Context) => partOf(key, () => new Map<string, PreparedFigure3D>(), into)

export type FigurePose3D = Entity | { root?: readonly number[]; matrices: readonly number[] }
export type Colour3D = string
export type FigureOptions3D = { owner?: number; material?: string; colour?: Colour3D; layerMask?: number; tag?: object }
export function drawFigure3D(renderer: Renderer, figure: string, source: FigurePose3D, options: FigureOptions3D = {}) {
  const pose = typeof source === 'number' ? source.get(pose3D) : source
  if (!pose) throw Error('Give the figure a pose3D before drawing.')
  const prepared = draws(renderer.shared(commands3D).own).get(figure)
  if (!prepared) throw new Error(`List ${figure} as a figure3D file in automata.json.`)
  const { parts, order } = prepared
  const { owner, material, colour = '#ffffff', layerMask = prepared.layerMask, tag } = options
  const mask = layerMask3D(layerMask)
  const joints = own3D(prepared.lifetime, boneRows3D(order, pose.matrices))
  const root = pose.root ?? pose.matrices
  queueFigure3D(
    renderer,
    { parts, root: { x: root[12]!, y: root[13]!, z: root[14]! }, data: { figure, joints, layerMask: mask, tag } },
    {
      ...(material && { material }),
      position3D: { x: 0, y: 0, z: 0 },
      color: colour,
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
