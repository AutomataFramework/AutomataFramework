import { drawFloats3D, drawMode3D } from '../../../src/features/backend/backend.ts'
import { expect, test } from 'bun:test'
import { createContext, provide } from '@automataframework/core'
import {
  compose3D,
  effectQuality3D,
  flicker3D,
  lampValues3D,
  lampsFor3D,
  projection3D,
  readEffects3D,
} from '../../../src/scene.ts'
import { beautify3D, drawBox3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/features/draw/draw.ts'
import { modernGLSL, modernWGSL } from '../../../src/features/light-shaders/modern.ts'
import { retroGLSL, retroWGSL } from '../../../src/features/light-shaders/retro.ts'
import { modernRoom } from '../../fixtures/beautify/rooms.ts'
import { shade } from '../../lib/reference-lights.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { reference } from '../figures/game.ts'
import { reader } from '../figures/files.ts'

const up = { x: 0, y: 1, z: 0 }
const origin = { x: 0, y: 0, z: 0 }
function floor(spot = false) {
  const source = modernRoom().lamps[0]!
  source.position3D = { x: 0, y: 3, z: 0 }
  source.direction3D = { x: 0, y: -1, z: 0 }
  source.lamp = { ...source.lamp, kind: spot ? 'spot' : 'point', strength: 1, color: { red: 1, green: 1, blue: 1 } }
  const uniforms = new Float32Array(drawFloats3D + 1).subarray(1)
  uniforms.set(compose3D(origin), 40)
  drawMode3D(uniforms)[0] = 1
  uniforms[39] = 0.04
  uniforms.set(lampValues3D([source], 0, 0), 64)
  return (x: number) => shade(uniforms, up, { ...origin, x }).lit
}
test('BFY-33 point attenuation and ambient outside the radius', () => {
  const sample = floor()
  expect(Math.abs(sample(0) - Math.sqrt(0.04 + 0.75 ** 2))).toBeLessThan(1 / 255)
  for (const x of [Math.sqrt(27), 6, 7]) expect(sample(x)).toBeCloseTo(0.2, 6)
})
test('BFY-34 portable lighting chunks and fragment uniforms', async () => {
  for (const chunk of [modernGLSL, modernWGSL, retroGLSL, retroWGSL])
    expect(chunk).not.toMatch(/\b(pow|exp|sin|cos|tan|atan)\b/)
  for (const surface of ['mesh', 'splat']) {
    const backend = referenceBackend3D()
    const variants = new Set<boolean>()
    backend.createProgram = (program) => {
      if (program.pass === surface) {
        variants.add(!!program.skinned)
        let vectors = 0
        for (const [declaration] of program.fragment.matchAll(/uniform\s+[^;]+;/g)) {
          const match = /^uniform\s+(\w+)\s+\w+(?:\[(\d+)\])?;/.exec(declaration)!
          vectors += Number(match[2] ?? 1) * Number(/^mat(\d)/.exec(match[1]!)?.[1] ?? 1)
        }
        expect(vectors).toBeGreaterThanOrEqual(12)
        expect(vectors).toBeLessThanOrEqual(224)
      }
      return program
    }
    // oxlint-disable-next-line no-await-in-loop
    await reference(reader(surface), backend)
    expect(variants).toEqual(new Set([false, true]))
  }
})
test('BFY-37 strongest reachable lamps in the same area, then path', () => {
  const room = modernRoom()
  const source = room.lamps[0]!
  const position3D = { x: 1, y: 1, z: 0 }
  room.lamps = ['e', 'd', 'b', 'a', 'c', 'off', 'far', 'other'].map((path) => ({
    name: source.name,
    direction3D: source.direction3D,
    path,
    on: path !== 'off',
    lamp: { ...source.lamp, radius: 1, strength: ['off', 'far', 'other'].includes(path) ? 8 : path === 'e' ? 2 : 1 },
    position3D: { ...position3D, x: path === 'far' ? 3 : path === 'other' ? -0.1 : 1 },
  }))
  for (const quality of [1, 2, 3] as const) {
    const pick = () =>
      lampsFor3D(room, room.areas[1]!, position3D, 0.5, effectQuality3D[quality].lamps).map((item) => item.path)
    expect(pick()).toEqual(['e', 'a', 'b', 'c'].slice(0, 2 ** (quality - 1)))
    expect(pick()).toEqual(pick())
  }
  expect(lampsFor3D(room, room.areas[1]!, { ...position3D, x: 2.5 }, 0, 4)).toHaveLength(1)
})
async function wall(modern: boolean, on: boolean, quality: 1 | 2 | 3, shine: number) {
  const backend = referenceBackend3D()
  backend.resize(32, 32)
  const drawing = provide(createContext(), () => {
    const frame = drawing3D(backend)
    frame.begin()
    frame.drawing.quality = quality
    const lighting = modernRoom()
    const x = modern ? 0.5 : -0.5
    const source = lighting.lamps[0]!
    source.on = on
    source.position3D = { x: 0.3, y: 1, z: 0.6 }
    source.lamp = { ...source.lamp, strength: 0.3 }
    lighting.lamps = [source]
    const settings = readEffects3D({
      room: { format: 1, id: 'room', kind: 'effects3D', materials: { wall: { shine } } },
    })
    beautify3D({ lighting, settings, tick: 0 })
    drawBox3D({ position3D: { x, y: 1, z: 0 }, material: 'wall', scale3D: { x: 0.5, y: 1, z: 0.1 } })
    return frame
  })
  drawing.render(
    projection3D({ position3D: { x: 0, y: 1, z: 3 }, target3D: { x: 0, y: 1, z: 0 } }, [32, 32], {
      left: 0,
      right: 32,
      top: 0,
      bottom: 32,
    }),
    () => {},
  )
  return (await backend.readTargets()).colour
}
test('BFY-36 a lamp cannot light a retro wall', async () => {
  expect(await wall(false, true, 3, 0)).toEqual(await wall(false, false, 3, 0))
  expect(await wall(true, true, 3, 0)).not.toEqual(await wall(true, false, 3, 0))
})
test('BFY-39 six tick flicker, Less motion and spot cone', () => {
  const source = modernRoom().lamps[0]!
  source.lamp = { ...source.lamp, flicker: 0.5 }
  expect(flicker3D(source, 0, 0)).toBe(flicker3D(source, 0, 0))
  expect(flicker3D(source, 5, 0)).toBe(flicker3D(source, 0, 0))
  expect(flicker3D(source, 6, 0)).not.toBe(flicker3D(source, 5, 0))
  for (const motion of [1, 2]) expect(flicker3D(source, 0, motion)).toBe(1)
  expect(floor(true)(0)).toBeCloseTo(floor()(0))
  expect(floor(true)(3)).toBeCloseTo(0.2)
})
test('BFY-39 shine only affects modern lighting above low quality', async () => {
  expect(await wall(false, true, 3, 1)).toEqual(await wall(false, true, 3, 0))
  expect(await wall(true, true, 1, 1)).toEqual(await wall(true, true, 1, 0))
  expect(await wall(true, true, 2, 1)).not.toEqual(await wall(true, true, 2, 0))
})
