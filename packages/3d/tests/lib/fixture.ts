import { fixtureRenderer } from './renderer.ts'
import { createSimulationHost, newState, drawFrame } from '@automataframework/core'
import { projection } from '../../src/scene.ts'
import { blockout, manifest } from './blockout/game.ts'
import { drawing3D, rasterBackend3D } from './reference-backend.ts'
import type { Targets } from '../../src/index.ts'
export function reference(reverse = false, hardware = false) {
  using own = createSimulationHost()
  const backend = rasterBackend3D(hardware)
  const [width, height] = manifest.size
  backend.resize(width, height)
  const game = blockout(reverse)
  const state = newState(game, { players: 1, seed: 1 }, own)
  const frame = drawing3D(fixtureRenderer(own), backend)
  frame.begin()
  drawFrame(game, state)
  frame.render(
    projection(frame.drawing.shot, manifest.size, { left: 0, top: 0, right: width, bottom: height }),
    () => {},
  )
  return backend.readTargets()
}

export function compare(actual: Targets, expected: Targets) {
  const { width, height, owner, colour, depth } = expected
  if (width !== actual.width || height !== actual.height) throw new Error('Wrong target size')
  const failures = { owner: 0, depth: 0, colour: 0 }
  for (let index = 0; index < owner.length; index++) {
    const x = index % width,
      y = Math.floor(index / width)
    let edge = false
    for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++)
      for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column++)
        if (owner[row * width + column] !== owner[index]) edge = true
    if (edge) continue
    if (owner[index] !== actual.owner[index]) failures.owner++
    if (!(Math.abs(depth[index]! - actual.depth[index]!) <= 1 / 4096)) failures.depth++
    for (let channel = index * 4; channel < index * 4 + 4; channel++)
      if (!(Math.abs(colour[channel]! - actual.colour[channel]!) <= 1)) failures.colour++
  }
  return failures
}
