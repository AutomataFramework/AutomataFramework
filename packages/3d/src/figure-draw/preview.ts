import { animationPlayback, contentIds, rendererHost, ticksPerSecond, type Renderer } from '@automataframework/core'
import { previewPage } from '@automataframework/core/browser'
import { blendWeights } from '../animation/blend.ts'
import { corrections } from '../animation/modifiers.ts'
import { loaded } from '../figure-content/play.ts'
import { motionKinds3D } from '../figure-content/motion.ts'
import { rig as rigComponent } from '../rig/rig.ts'
import { clipLayer, pose as poseComponent, poseFigure, type ClipLayer } from '../rig/pose.ts'

type Preview = { entity: number; figure: string; matrices: number[]; root: number[] }
const key = Symbol('preview pose')
export function previewPose(renderer: Renderer, figure: string, source: object | number) {
  const pose = rendererHost(renderer).parts.get(key) as Preview | undefined
  if (pose?.figure === figure && (typeof source !== 'number' || pose.entity === source)) return pose
}

export function enablePoses(renderer: Renderer) {
  previewPage(rendererHost(renderer)).pose3D = (simulation, request, resolve) => {
    const entity = simulation
      .query(rigComponent, poseComponent)
      .find((one) =>
        request.entity === undefined ? one.get(rigComponent)!.figure === request.figure : one === request.entity,
      )
    if (entity === undefined) throw Error('Choose a figure on the stage.')
    const figure = entity.get(rigComponent)!.figure
    const { rig, clips } = loaded(simulation.entities, figure)
    const playback = entity.get(animationPlayback)
    const values = { ...playback?.values, ...request.parameters }
    const file = playback && simulation.content(motionKinds3D.animation3D, playback.id)
    const ids = contentIds(simulation, motionKinds3D.clip3D)
    function sample(id: string, weight = 1): ClipLayer {
      const source = ids.includes(id) ? simulation.content(motionKinds3D.clip3D, id) : undefined
      const clip = clips.has(id) ? id : source?.source.clip
      if (!clip || !clips.has(clip)) throw Error('Unknown figure clip "' + id + '".')
      return {
        clip,
        weight,
        speed: 1,
        loop: false,
        ticks: ((request.frame ?? 0) * ticksPerSecond) / (source?.framesPerSecond ?? ticksPerSecond),
      }
    }
    const layers = resolve(entity).map(({ clip, joints }) => {
      const space = file?.blendSpaces?.find((item) => item.id === clip)
      if (!space) return Object.assign(sample(clip), joints && { joints })
      const weights = blendWeights(space, Number(values[space.x]), space.y ? Number(values[space.y]) : 0)
      const samples = space.points.map((point) =>
        Object.assign(sample(point.clip, weights[point.id]), joints && { joints }),
      )
      return Object.assign(sample(space.points[0]!.clip), { samples })
    })
    const root = [...entity.get(poseComponent)!.root]
    const matrices: number[] = []
    const modifiers = file?.modifiers?.length ? [corrections(simulation, entity, file.modifiers, values, matrices)] : []
    poseFigure(rig, [clipLayer(clips, layers), ...modifiers], new Float32Array(root), matrices)
    const pose = { entity, figure, root, matrices }
    rendererHost(renderer).parts.set(key, pose)
    return () => {
      if (rendererHost(renderer).parts.get(key) === pose) rendererHost(renderer).parts.delete(key)
    }
  }
}
