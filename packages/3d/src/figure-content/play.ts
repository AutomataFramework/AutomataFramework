import {
  hostOf,
  ticksPerSecond,
  type SimulationHost,
  type Entity,
  type World,
  type Vector3D,
} from '@automataframework/core'
import { compose3D, type Quaternion3D } from '../geometry/matrix.ts'
import { rig3D } from '../rig/rig.ts'
import { pose3D, clips3D, clipLayer3D, poseFigure3D, type ClipLayer3D, type PoseLayer3D } from '../rig/pose.ts'
import type { Figure3D, Figures3D } from './read.ts'

export type FigurePlacement3D = { position3D: Vector3D; rotation3D?: Quaternion3D; scale3D?: Vector3D }
const key = Symbol('figures')
export function giveFigures3D(figures: Figures3D, into: SimulationHost) {
  into.parts.set(key, figures)
}
export function loaded(world: World, id: string) {
  const figure = (hostOf(world).parts.get(key) as Figures3D | undefined)?.get(id)
  if (!figure)
    throw new Error(
      `This game steps the figure "${id}", but it was not loaded. List its figure3D file in automata.json.`,
    )
  return figure
}
export function placeFigure3D(entity: Entity, { position3D, rotation3D, scale3D }: FigurePlacement3D) {
  entity.get(pose3D)!.root = Array.from(compose3D(position3D, rotation3D, scale3D))
}
export function spawnFigure3D(world: World, figure: string, placement?: FigurePlacement3D) {
  const joints = loaded(world, figure).rig.joints.map((joint) => joint.name)
  const entity = world.spawn(rig3D({ figure, joints }), pose3D, clips3D)
  if (placement) placeFigure3D(entity, placement)
  return entity
}
export function playClip3D(
  world: World,
  entity: Entity,
  clip: string,
  options: Partial<Omit<ClipLayer3D, 'clip'>> = {},
  layer = 0,
) {
  const { layers } = entity.get(clips3D)!
  if (!Number.isInteger(layer) || layer < 0 || layer > layers.length)
    throw new Error('Choose an existing layer or the next free layer.')
  const source = loaded(world, entity.get(rig3D)!.figure).clips.get(clip)
  if (!source) throw new Error(`This figure has no clip named "${clip}".`)
  layers[layer] = { ticks: 0, speed: 1, weight: 1, loop: source.loop, ...options, clip }
}
export const figureTick = Symbol('figure tick')
export type PreparedPose = { markers: (() => void)[]; modifiers: PoseLayer3D[] }
export type FigureTick = {
  prepare(entity: Entity, figure: Figure3D): PreparedPose | undefined
  poses: Map<Entity, PreparedPose>
}

export function stepFigures3D(world: World, more?: (entity: Entity, figure: Figure3D) => readonly PoseLayer3D[]) {
  const tick = hostOf(world).parts.get(figureTick) as FigureTick | undefined
  for (const entity of world.query(rig3D, pose3D, clips3D)) {
    const trait = entity.get(rig3D)!
    const figure = loaded(world, trait.figure)
    const { rig, clips } = figure
    trait.joints = rig.joints.map((joint) => joint.name)
    const { layers } = entity.get(clips3D)!
    for (const layer of layers) {
      if (layer.managed) continue
      const clip = clips.get(layer.clip)
      layer.ticks++
      if (!layer.loop && clip && layer.speed > 0) {
        const end = -Math.floor((-clip.seconds * ticksPerSecond) / layer.speed)
        if (layer.ticks > end) layer.ticks = end
      }
    }
    const prepared = tick?.prepare(entity, figure)
    const { root, matrices } = entity.get(pose3D)!
    poseFigure3D(
      rig,
      [clipLayer3D(clips, layers), ...(more?.(entity, figure) ?? []), ...(prepared?.modifiers ?? [])],
      new Float32Array(root),
      matrices,
    )
  }
}
