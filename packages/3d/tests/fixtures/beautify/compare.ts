import './browser.ts'
import type { SurfaceFrame3D } from '../../../src/features/backend/backend.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

export type RoomSample = { target: number[]; actual: number[]; maximumError: number }
declare global {
  interface Window {
    roomFrame: SurfaceFrame3D
    compareRoom: typeof compare
    figureModes: () => number[]
  }
}
window.figureModes = () =>
  window.roomFrame.draws
    .filter(({ uniforms }) => uniforms[35] === 31)
    .map(({ uniforms }) => new Uint32Array(uniforms.buffer)[59]!)
async function compare() {
  const stage = window['__automata3D']
  const { width, height, owner, colour } = await stage.readTargets3D()
  const reference = referenceBackend3D()
  reference.resize(width, height)
  reference.drawSurfaces({
    ...window.roomFrame,
    draws: window.roomFrame.draws.filter(({ uniforms }) => [12, 22].includes(uniforms[35]!)),
  })
  const expected = await reference.readTargets()
  return [12, 22].map((id) => {
    const points = []
    let maximumError = 0
    for (const [index, value] of owner.entries()) {
      if (
        value !== id ||
        ![0, -1, 1, -width, width].every(
          (offset) => owner[index + offset] === id && expected.owner[index + offset] === id,
        )
      )
        continue
      const start = 4 * index
      const target = Array.from(expected.colour.slice(start, start + 4))
      const actual = Array.from(colour.slice(start, start + 4))
      for (let channel = 0; channel < 4; channel++)
        maximumError = Math.max(maximumError, Math.abs(target[channel]! - actual[channel]!))
      points.push({ target, actual })
    }
    if (!points.length) throw new Error('No interior pixels for ' + id)
    const { target, actual } = points[Math.floor(points.length / 2)]!
    return { target, actual, maximumError }
  })
}
window.compareRoom = compare
