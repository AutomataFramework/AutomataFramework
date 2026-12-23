import { partOf, type Renderer } from '@automataframework/core'
import { frameCommands3D } from '../../src/draw/commands.ts'

// CPU reference tests submit commands synchronously without opening a device.
const key = Symbol('fixture renderer')
export function fixtureRenderer(renderer?: Renderer) {
  const slot = partOf(key, () => {
    const commands = frameCommands3D()
    return { current: { shared: () => commands, previous: () => undefined, tickProgress: 1 } as unknown as Renderer }
  })
  if (renderer) slot.current = renderer
  return slot.current
}
