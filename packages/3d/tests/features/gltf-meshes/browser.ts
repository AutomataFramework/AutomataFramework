import { hostOf } from '@automataframework/core'
import { playFixture } from '../../lib/play.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { drawModel3D, camera3D, light3D } from '../../../src/index.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { compare } from '../../lib/fixture.ts'
const weight = (pixel: number) => Math.min(1, Math.max(0, (pixel + 0.5 - 24) / 16))
async function render() {
  const origin = { x: 0, y: 0, z: 0 }
  const stage = await playFixture(
    {
      init: () => 0,
      update: (state) => state,
      draw(state) {
        const renderer = fixtureRenderer(hostOf(state))
        camera3D(renderer, {
          position3D: { ...origin, z: 2 },
          target3D: origin,
          near: 1,
          far: 3,
          fieldOfView: 90,
        })
        light3D(renderer, { sunDirection3D: { ...origin, z: 1 }, ambient: 0 })
        drawModel3D(renderer, 'crate', { position3D: origin, owner: 4321 })
      },
    },
    {
      manifest: {
        ...manifest,
        look3D: 'plain',
        size: [64, 64],
        assets: [{ kind: 'model3D', path: 'crate.glb', id: 'crate' }],
      },
    },
  )
  stage.limitPixelRatio(1)
  stage.fit(64, 64)
  stage.drawNow()
  const actual = await stage.readTargets3D()
  const backend = stage.rendererName3D()
  stage.release()
  const colour = new Uint8Array(64 * 64 * 4),
    owner = new Uint16Array(64 * 64),
    depth = new Float32Array(64 * 64).fill(1)
  for (let row = 0; row < 64; row++)
    for (let column = 0; column < 64; column++) {
      const index = row * 64 + column
      colour[index * 4 + 3] = 255
      if (row < 16 || row >= 48 || column < 16 || column >= 48) continue
      owner[index] = 4321
      depth[index] = 0.75
      const horizontal = weight(column),
        vertical = weight(row)
      const red = (1 - horizontal) * (1 - vertical) + horizontal * vertical
      colour.set(
        [red, horizontal, vertical].map((value) => Math.round(value * 255)),
        index * 4,
      )
    }
  return { backend, ...compare(actual, { width: 64, height: 64, colour, depth, owner }) }
}
Object.assign(window, { renderCrate: render })
export type RenderCrate = typeof render
