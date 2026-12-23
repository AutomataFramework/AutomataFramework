import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { provide, createContext } from '@automataframework/core'
import { beautify3D, drawBox3D, light3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { projection3D, readEffects3D, compose3D } from '../../../src/scene.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
function render(sun: number | undefined, tint = '#ffffff', material?: string, level = 0.2) {
  return provide(createContext(), () => {
    const backend = referenceBackend3D()
    backend.resize(80, 80)
    const frame = drawing3D(fixtureRenderer(), backend)
    frame.begin()
    const position3D = { x: 0, y: 0, z: 0 }
    const direction3D = { x: 0, y: 0, z: 1 }
    light3D(fixtureRenderer(), { ambient: level, sunDirection3D: direction3D })
    const settings = readEffects3D({
      file: {
        format: 1,
        id: 'test',
        kind: 'effects3D',
        materials: { paint: { color: '#0080ff' }, torch: { glow: 1 } },
        lightings: { room: { mode: 'retro', level, sun, tint, direction3D } },
      },
    })
    if (sun !== undefined)
      beautify3D(fixtureRenderer(), {
        settings,
        tick: 0,
        lighting: {
          lamps: [],
          areas: [
            {
              path: 'room',
              name: 'room',
              priority: 0,
              world: compose3D(position3D),
              region: { shape: 'sphere', radius: 5 },
              lighting: settings.lightings.room!,
            },
          ],
        },
      })
    drawBox3D(fixtureRenderer(), { position3D, ...(material && { material }) })
    frame.render(
      projection3D({ position3D: { x: 1, y: 1, z: 2 }, target3D: position3D }, [80, 80], {
        left: 0,
        top: 0,
        right: 80,
        bottom: 80,
      }),
      () => {},
    )
    return backend.readTargets()
  })
}
test('BFY-25 zero sun is flat on every face and full sun matches the frame', async () => {
  const { colour, owner } = await render(0)
  expect(new Set([...owner].flatMap((id, index) => (id ? [colour[index * 4 + 3]] : [])))).toEqual(new Set([51]))
  expect((await render(1)).colour).toEqual((await render(undefined)).colour)
})
async function centre(...args: Parameters<typeof render>) {
  const { colour, width, height } = await render(...args)
  const start = 4 * ((height / 2) * width + width / 2)
  return Array.from(colour.subarray(start, start + 4))
}
test('BFY-30 tint and paint multiply colour while glow sets a floor on light', async () => {
  expect(await centre(0, '#ff8040')).toEqual([255, 128, 64, 51])
  expect(await centre(0, '#ffffff', 'paint')).toEqual([0, 128, 255, 51])
  expect(await centre(0, '#ff8040', 'paint')).toEqual([0, 64, 64, 51])
  expect(await centre(0, '#ffffff', 'torch', 0)).toEqual([255, 255, 255, 255])
})
