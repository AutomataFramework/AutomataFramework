import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { memory } from '../lib/render-memory.ts'
import { clockDigest } from './clock-samples.ts'
import { setup } from './sky.ts'

export const daylight = (api: Api) =>
  withOwner(api, async (owner) => {
    const { draw, graph, settings, look, passes } = setup(owner, 'day', 'scattering')
    const clock = { latitude: 42, day: 81, north: 0 }
    const morning = { ...look.air, clock, time: 6 }
    const sunset = { ...morning, id: 'sunset', time: 18 }
    const files = {
      looks: new Map(),
      atmospheres: new Map([
        [morning.id, morning],
        [sunset.id, sunset],
      ]),
    }
    const results = []
    for (let step = 0; step <= 12; step++) {
      const weather = { id: sunset.id, strength: step / 12 }
      look.air = adaptLook3D(look.look, 'medium', false, files, weather).air
      const sun = look.air.sun!
      settings.sun = { ...sun, direction: sun.direction3D }
      for (let frame = 0; frame < 2; frame++) {
        // oxlint-disable-next-line no-await-in-loop -- compare the moving frame with its settled successor
        const bytes = await draw()
        const row = graph.trace().find(({ node }) => node === 'atmosphere')!
        const pixel = (y: number) => Array.from(bytes.slice((y * 160 + 80) * 4, (y * 160 + 80) * 4 + 3))
        results.push({
          time: look.air.time,
          direction: sun.direction3D,
          builds: row.skyRebuilds,
          passes: row.passes,
          memory: memory(owner),
          zenith: pixel(4),
          halo: pixel(29),
          horizon: pixel(45),
          // oxlint-disable-next-line no-await-in-loop -- hash the readback before reusing the target
          hash: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
        })
      }
    }
    graph.destroy()
    return { api: owner.gpu.api, size: passes.skyCubeSize, sky: passes.sky, digest: await clockDigest(), results }
  })
