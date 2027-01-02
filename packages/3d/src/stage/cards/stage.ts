import { cardLighting } from './lighting.ts'
import type { SpriteCommand } from '../../sprites/sprite.ts'
import { shadowShapes } from './occluders.ts'
import type { ResolvedScene } from '../../scene/resolve.ts'
import {
  rendererHost,
  sceneLighting,
  type SimulationView,
  stageCards2D,
  type Renderer,
  type CardFrame2D,
  type StageCard2D,
} from '@automataframework/core'
import { defaultShot3D } from '../../cameras/camera.ts'
import { commands3D, queue } from '../../draw/commands.ts'
import { lightSchema } from '../../materials/light.ts'
import type { selectLook3D } from '../pipeline-select/select.ts'

function camera({ area: { left, top, width, height }, front, back }: CardFrame2D) {
  const x = left + width / 2,
    y = -top - height / 2
  const z = Math.max(2, front + 1)
  const far = z - Math.min(0, back) + 1
  const shot: import('../../cameras/camera.ts').Shot = {
    position3D: { x, y, z },
    target3D: { x, y, z: 0 },
    near: 0,
    far,
  }
  const matrix = new Float32Array([
    2 / width,
    0,
    0,
    0,
    0,
    2 / height,
    0,
    0,
    0,
    0,
    -1 / far,
    0,
    (-2 * x) / width,
    (-2 * y) / height,
    z / far,
    1,
  ])
  return { shot, matrix, projection: { type: 'orthographic' as const, height } }
}

function stageLight({ component, position3D }: CardFrame2D['lights'][number]) {
  const light = lightSchema.parse(component)
  if (light.type === 'sun') return light
  const offset = light.position3D
  return {
    ...light,
    position3D: { x: position3D.x + offset.x, y: position3D.y + offset.y, z: position3D.z + offset.z },
  }
}

function submit(
  renderer: Renderer,
  card: StageCard2D,
  view: ReturnType<typeof camera>,
  afterGround: boolean,
  radial?: SpriteCommand['radial'],
) {
  const { options, rotation, position3D, picture, size } = card
  const rotation3D = { x: 0, y: 0, z: -Math.sin(rotation / 2), w: Math.cos(rotation / 2) }
  const sprite = { ...options, scale: 1, position3D, rotation3D }
  queue(
    renderer,
    {
      picture,
      sprite,
      size,
      card,
      afterGround,
      ...(radial && options.shading === 'lit' && { radial }),
      projection: view.matrix,
      stageEye: view.shot.position3D,
    },
    sprite,
  )
}

export function stageView(renderer: Renderer, pipelines: ReturnType<typeof selectLook3D>) {
  const source = renderer.plan.moduleNames.includes('2d') ? renderer.shared(stageCards2D) : undefined
  const drawing = renderer.shared(commands3D)
  const casters = shadowShapes(renderer)
  let last: string | undefined
  let room: ResolvedScene | undefined
  let lightOf = stageLight
  let sceneLights: ReturnType<typeof stageLight>[] = []
  let cards = cardLighting()
  let frameLights: ReturnType<typeof stageLight>[] = []
  return {
    scene: () => room,
    finish: source?.finish,
    lights(simulation: SimulationView, scene?: ResolvedScene) {
      room = scene
      const { flicker } = simulation.shared(sceneLighting)
      const key = rendererHost(renderer).hitFlash ? 'normal' : 'reduced'
      lightOf = (item) => {
        const light = stageLight(item)
        const gain = flicker[light.id]?.[key]
        if (gain === undefined) return light
        return light.type === 'sun' ? { ...light, lux: light.lux * gain } : { ...light, lumens: light.lumens * gain }
      }
      sceneLights = (scene?.objects ?? []).flatMap(({ components, visible, world }) => {
        const component = components?.light3D
        if (!visible || !component) return []
        const position3D = { x: world[12]!, y: world[13]!, z: world[14]! }
        return [lightOf({ component, position3D })]
      })
    },
    stageLights(focus: import('@automataframework/core').Vector3D) {
      const state = pipelines.state()
      if (state?.lampFrame) state.lampFrame.focus = focus
      state?.stageLights?.([...sceneLights, ...frameLights], cards.lamps)
      sceneLights = []
    },
    compose: (target: string) => source?.compose?.(target),
    prepare() {
      const budget = pipelines.state()?.lampFrame
      const lighting = (source?.readLit && pipelines.frameLook()?.look.lighting) ?? pipelines.selected().lighting
      const lowered = lighting === 'retro' || lighting === 'painted'
      const frame =
        source?.readLit?.({
          lighting,
          quality: pipelines.quality(),
          available:
            Math.min(pipelines.passes().lights, budget?.capacity ?? Infinity) -
            (budget?.owned ?? 0) -
            sceneLights.filter((light) => light.type !== 'sun' && (light.type !== 'area' || lowered)).length,
        }) ?? source?.read?.()
      cards = cardLighting(frame?.radial)
      frameLights = frame?.lights.map(lightOf) ?? []
      if (!frame) return
      const { atmosphere, filters } = frame
      const key = JSON.stringify([pipelines.current(), atmosphere, filters])
      if (last !== key) {
        if (atmosphere || filters)
          pipelines.setLook3D({ ...(atmosphere && { atmosphere }), ...(filters && { filters }) })
        last = key
      }
      const view = camera(frame)
      // The sorted stage places each ground target immediately before the cards it must not shade.
      let groundLayer: number | undefined
      for (const card of frame.cards) {
        const layer = card.layer ?? 0
        if (card.image.groundShadow) groundLayer = layer
        submit(renderer, card, view, layer === groundLayer, cards.radial)
      }
      if (pipelines.selected().lighting !== 'plain') casters(frame.occluders)
      if (drawing.shot !== defaultShot3D) return
      drawing.background = frame.background
      return view
    },
  }
}
