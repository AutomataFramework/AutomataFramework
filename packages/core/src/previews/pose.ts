import type { Simulation, Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { gameTick } from '../numbers/timers.ts'
import { advance } from '../clips/machine.ts'
import { animationPlayback, playingClip2D } from '../world/traits.ts'
import { clip2D } from '../clips/clip.ts'
import type { AnimationFile2D } from '../clips/animation.ts'
import type { AnimationFile3D } from '../clips/skeleton.ts'
import { previewPage, type PoseRequest } from '../preview-ports/types.ts'
import { entitiesOf } from '../snapshot/snapshot.ts'

export function pose(renderer: Renderer, simulation: Simulation, request: PoseRequest) {
  const { clip, parameters, frame = 0, figure } = request
  if (!Number.isSafeInteger(frame) || frame < 0) throw Error('Choose a non-negative frame.')
  const entities = entitiesOf(simulation.entities)
  const entity = entities.find((id) => id === request.entity)
  if (entity === undefined && !figure) throw Error('Choose an entity or figure.')
  function resolve(id: number) {
    const subject = entities.find((one) => one === id)!
    const machine = subject.get(animationPlayback)
    if (clip) return [{ clip }]
    if (!machine) {
      const playing = subject.get(playingClip2D)
      if (!playing) throw Error('Choose a clip or a running animation.')
      return [{ clip: playing.id }]
    }
    const file = simulation.content<AnimationFile2D | AnimationFile3D>(machine.kind, machine.id)
    for (const [key, value] of Object.entries(parameters ?? {})) {
      const type = file.parameters[key]
      if (
        !Object.hasOwn(file.parameters, key) ||
        (type === 'number' ? !Number.isFinite(value) : typeof value !== 'boolean')
      )
        throw Error('Invalid animation parameter "' + key + '".')
    }
    const values = { ...machine.values, ...parameters }
    return file.layers.map((layer, index) => {
      const { state } = advance(layer, values, gameTick(simulation), machine.layers[index])
      return 'joints' in layer && layer.joints ? { clip: state.clip, joints: layer.joints } : { clip: state.clip }
    })
  }
  const previewPose = previewPage(rendererHost(renderer)).pose3D
  if (
    figure ||
    (previewPose &&
      entity !== undefined &&
      !entity.has(playingClip2D) &&
      entity.get(animationPlayback)?.kind !== 'animation2D')
  ) {
    if (!previewPose) throw Error('Open a 3D stage first.')
    return previewPose(simulation, request, resolve)
  }
  const frames = resolve(entity!).map((layer) => {
    const picture = simulation.content(clip2D, layer.clip).frames[frame]?.picture
    if (!picture) throw Error('Choose a frame in "' + layer.clip + '".')
    return picture
  })
  const shown = { entity: entity!, frames }
  const page = previewPage(rendererHost(renderer))
  page.picture = shown
  return () => {
    if (page.picture === shown) delete page.picture
  }
}
