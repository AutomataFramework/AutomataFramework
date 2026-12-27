import {
  action,
  gameTick,
  lerp,
  sceneActionParams,
  sceneLighting,
  type ActionCall,
  type Simulation,
} from '@automataframework/core'
import { changeObject2D, type SceneFinder2D } from '../scene/subjects.ts'
import { scene2D } from '../scene/scene.ts'
import type { Light2D } from './types.ts'

type Parameters = ReturnType<typeof sceneActionParams.light.parse>

function change(simulation: Simulation, value: Parameters, { own }: ActionCall, share: number) {
  const finder = simulation.plan.subjects.find((one): one is SceneFinder2D => 'change2D' in one)
  const objects = finder?.sceneObjects(simulation, simulation.content(scene2D, finder.scene2D))
  for (const name of typeof value.light === 'string' ? [value.light] : value.light) {
    const item = objects?.find((object) => (object.components?.light2D as Light2D | undefined)?.id === name)
    if (!item) throw Error('No light named "' + name + '".')
    const light = item.components!.light2D as Light2D
    const start = Number((own['start:' + name] ??= light.intensity ?? 1))
    const flickering = value.flicker && share < 1
    const intensity = flickering && !value.ticks ? start : lerp(start, start * (value.strength ?? 1), share)
    if (value.flicker) {
      const { flicker } = simulation.shared(sceneLighting)
      const tick = gameTick(simulation)
      const age = tick - Number(own.start)
      if (share === 1 || age >= value.flicker) delete flicker[name]
      else {
        // Only the low bit of the scene action's FNV hash is read. Its prime and offset are odd.
        const normal = new TextEncoder().encode(name + tick).reduce((bit, byte) => bit ^ (byte & 1), 1)
        flicker[name] = { normal, reduced: Math.abs((2 * (age + 1)) / value.flicker - 1) }
      }
    }
    changeObject2D(simulation, item.id, {
      ...(value.on !== undefined && (value.on || share === 1) && { visible: value.on }),
      components: { light2D: { intensity, ...(value.colour && !flickering && { colour: value.colour }) } },
    })
  }
}

export const changeLight = action({
  name: 'light2D',
  label: 'Change 2D lights',
  params: sceneActionParams.light,
  run(simulation, value, call) {
    const duration = Math.max(value.ticks ?? 0, value.flicker ?? 0)
    const now = gameTick(simulation)
    call.own.start ??= now
    const share = duration ? Math.min(1, (now - Number(call.own.start) + 1) / duration) : 1
    change(simulation, value, call, share)
    return share === 1 ? 'done' : 'running'
  },
  finish(simulation, value, call) {
    change(simulation, value, call, 1)
  },
})
