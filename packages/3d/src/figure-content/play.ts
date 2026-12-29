import {
  hostOf,
  ticksPerSecond,
  type SimulationHost,
  type Entity,
  type World,
  type Vector3D,
} from '@automataframework/core'
import { compose, type Quaternion } from '../geometry/matrix.ts'
import { rig as rigComponent } from '../rig/rig.ts'
import { pose, clips as clipComponent, clipLayer, poseFigure, type ClipLayer, type PoseLayer } from '../rig/pose.ts'
import type { Figure, Figures } from './read.ts'

/** Positions, rotates and scales a figure instance. */
export type FigurePlacement = { position3D: Vector3D; rotation3D?: Quaternion; scale3D?: Vector3D }
const key = Symbol('figures')
/**
 * Installs loaded figures on a simulation host.
 * @param figures - Figures indexed by ID.
 * @param into - Host receiving the figures.
 */
export function giveFigures(figures: Figures, into: SimulationHost) {
  into.parts.set(key, figures)
}
export function registeredFigure(world: World, id: string) {
  return (hostOf(world).parts.get(key) as Figures | undefined)?.get(id)
}
export function loaded(world: World, id: string) {
  const figure = registeredFigure(world, id)
  if (!figure)
    throw new Error(
      `This game steps the figure "${id}", but it was not loaded. List its figure3D file in automata.json.`,
    )
  return figure
}
/** Set a figure's root transform before posing it.
 * @param entity - Entity with the pose trait.
 * @param placement - Position and optional rotation and scale.
 * @example `placeFigure(guide, { position3D })`
 */
export function placeFigure(entity: Entity, { position3D, rotation3D, scale3D }: FigurePlacement) {
  entity.get(pose)!.root = Array.from(compose(position3D, rotation3D, scale3D))
}
/** Create an entity with the rig, pose and clip layers of a loaded figure.
 * @param world - Entity world for the new figure.
 * @param figure - Loaded figure id.
 * @param placement - Initial transform.
 * @example `spawnFigure(simulation.entities, 'guide')`
 */
export function spawnFigure(world: World, figure: string, placement?: FigurePlacement) {
  const joints = loaded(world, figure).rig.joints.map((joint) => joint.name)
  const entity = world.spawn(rigComponent({ figure, joints }), pose, clipComponent)
  if (placement) placeFigure(entity, placement)
  return entity
}
/** Start an animation clip on one layer of a figure.
 * @param world - Entity world containing the figure.
 * @param entity - Figure to animate.
 * @param clip - Clip name in the figure.
 * @param options - Playback speed, weight and other layer overrides.
 * @param layer - Existing layer index or the next free index, starting at zero.
 * @example `playClip3D(simulation.entities, guide, 'wave')`
 */
export function playClip3D(
  world: World,
  entity: Entity,
  clip: string,
  options: Partial<Omit<ClipLayer, 'clip'>> = {},
  layer = 0,
) {
  const { layers } = entity.get(clipComponent)!
  if (!Number.isInteger(layer) || layer < 0 || layer > layers.length)
    throw new Error('Choose an existing layer or the next free layer.')
  const source = loaded(world, entity.get(rigComponent)!.figure).clips.get(clip)
  if (!source) throw new Error(`This figure has no clip named "${clip}".`)
  layers[layer] = { ticks: 0, speed: 1, weight: 1, loop: source.loop, ...options, clip }
}
export const figureTick = Symbol('figure tick')
export type PreparedPose = { markers: (() => void)[]; modifiers: PoseLayer[] }
export type FigureTick = {
  prepare(entity: Entity, figure: Figure): PreparedPose | undefined
  poses: Map<Entity, PreparedPose>
}

/** Advance each figure's clips and recompute its joint matrices.
 * @param world - Entity world containing the figures.
 * @param more - Optional function returning extra pose layers per figure.
 * @param only - Advance just this figure when supplied.
 * @example `stepFigures(simulation.entities, () => [strideLayer(walked)])`
 */
export function stepFigures(
  world: World,
  more?: (entity: Entity, figure: Figure) => readonly PoseLayer[],
  only?: Entity,
) {
  const tick = hostOf(world).parts.get(figureTick) as FigureTick | undefined
  for (const entity of only === undefined ? world.query(rigComponent, pose, clipComponent) : [only]) {
    const trait = entity.get(rigComponent)!
    const figure = loaded(world, trait.figure)
    const { rig, clips } = figure
    trait.joints = rig.joints.map((joint) => joint.name)
    const { layers } = entity.get(clipComponent)!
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
    const { root, matrices } = entity.get(pose)!
    poseFigure(
      rig,
      [clipLayer(clips, layers), ...(more?.(entity, figure) ?? []), ...(prepared?.modifiers ?? [])],
      new Float32Array(root),
      matrices,
    )
  }
}
