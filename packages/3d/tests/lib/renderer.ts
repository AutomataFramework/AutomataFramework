import { createSimulationHost, type Renderer, type SimulationHost } from '@automataframework/core'
import { frameCommands3D } from '../../src/draw/commands.ts'
const key = Symbol('fixture renderer')
export function fixtureRenderer(own: SimulationHost = createSimulationHost(), renderer?: Renderer): Renderer {
  const slot = own as SimulationHost & { [key]?: Renderer }
  if (renderer) slot[key] = renderer
  if (!slot[key]) {
    const commands = frameCommands3D(own)
    slot[key] = { host: own, shared: () => commands, previous: () => undefined, tickProgress: 1 } as unknown as Renderer
  }
  return slot[key]
}
