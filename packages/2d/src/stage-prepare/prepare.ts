import { cameraShake, type FilterEntry, type Renderer, type SimulationView } from '@automataframework/core'
import { sortLayers } from '../camera/projection.ts'
import { between, cameraForFrame, cameraState2D } from '../camera/rig.ts'
import { shakenCamera } from '../camera/shake.ts'
import { releaseOldBlocks } from '../draw/tiles.ts'
import * as drawing from '../renderer/renderer.ts'
import { cameras2D } from '../scene/cameras.ts'
import { scene2D } from '../scene/scene.ts'
import { sceneObjects } from '../scene/subjects.ts'

const readCamera = ({ simulation, settings }: { simulation: SimulationView; settings: string | undefined }) =>
  cameraForFrame(simulation, settings)

export function prepare(simulation: SimulationView, renderer: Renderer, id?: string) {
  const live = drawing.started(renderer)
  releaseOldBlocks(renderer)
  drawing.beginFrame(renderer)
  live.content = simulation.content
  const scene = id ? simulation.content(scene2D, id) : undefined
  if (live.planes.scene !== scene) live.planes = sortLayers(scene)
  live.layer = live.planes.player
  if (!live.composed && scene?.filters) live.cards.list(scene.filters as unknown as readonly FilterEntry[])
  const source = { simulation, settings: scene?.camera }
  const camera = readCamera(source)
  const from = camera && renderer.previous(source, readCamera, 'camera2D')
  const interpolated =
    from && camera && renderer.tickProgress < 1 && !simulation.shared(cameraState2D).rig.cut
      ? between(from, camera, renderer.tickProgress)
      : camera
  const shake = cameraShake(renderer)
  live.camera = shake
    ? shakenCamera(
        interpolated ?? { position2D: { x: live.width / 2, y: live.height / 2 }, zoom: 1 },
        shake,
        scene?.camera ? simulation.content(cameras2D, scene.camera).limits : undefined,
      )
    : interpolated
  if (scene) live.drawScene?.(simulation, sceneObjects(simulation, scene), scene.tilemaps)
}
