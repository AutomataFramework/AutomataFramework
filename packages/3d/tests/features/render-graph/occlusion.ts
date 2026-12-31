import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { qualityPresets } from '../../../src/appearance/passes.ts'
import type { PassSettings } from '../../../src/appearance/types.ts'
import { projection } from '../../../src/cameras/camera.ts'
import { physicalNodes } from '../../../src/look-engine/physical/nodes.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { roomBox } from '../../fixtures/room.ts'
import { vintageNodes } from '../../../src/look-engine/retro/nodes.ts'
import { vintageDefaults } from '../../../src/look-engine/grid/settings.ts'
import { frame } from './frame.ts'

const width = 320,
  height = 180
const direction = { x: -1, y: 1, z: -0.35 }
const meshes = [
  roomBox('plaster', { x: 0, y: -0.1, z: 0 }, { x: 5, y: 0.2, z: 3 }, 1),
  roomBox('wood', { x: 0, y: 0.35, z: 0 }, { x: 0.7, y: 0.7, z: 0.7 }, 2),
]
const wall = roomBox('brick', { x: -2.35, y: 1.15, z: 0 }, { x: 0.1, y: 2.3, z: 5 }, 3)
// Check the ungraded colour so the screen's palette cannot hide a second shadow.
function finishError(colour: Uint8Array, finished: Uint8Array, occlusion: Uint8Array) {
  const red = (x: number, y: number) => occlusion[(y * (width / 2) + x) * 4]! / 255
  let error = 0
  for (let y = 113; y < 119; y++) {
    for (let x = 140; x < 155; x++) {
      const u = x / 2 - 0.25,
        v = y / 2 - 0.25
      const left = Math.floor(u),
        top = Math.floor(v)
      const row = (line: number) => red(left, line) * (1 - u + left) + red(left + 1, line) * (u - left)
      const ambient = row(top) * (1 - v + top) + row(top + 1) * (v - top)
      for (let channel = 0; channel < 3; channel++) {
        const index = 4 * (y * width + x) + channel
        error = Math.max(error, Math.abs(finished[index]! - colour[index]! * (0.4 + 0.6 * ambient)))
      }
    }
  }
  return error
}

export const room = (api: Api) =>
  withOwner(api, async (owner) => {
    const { targets, renderer } = owner
    renderer.setSize(width, height, false)
    const view = frame(width, height)
    const camera = {
      ...view.camera,
      position3D: { x: 0, y: 3, z: 4 },
      target3D: { x: 0, y: 0.15, z: 0 },
      projection: { type: 'orthographic' as const, height: 2.6 },
    }
    async function capture(
      retro: boolean,
      ambientOcclusion: PassSettings['ambientOcclusion'],
      contactShadows: PassSettings['contactShadows'],
      shadows = true,
    ) {
      targets.destroy()
      targets.resize(width, height)
      const passes = {
        ...qualityPresets.low,
        ambientOcclusion,
        contactShadows,
        shadowCascades: 0,
        hdr: true,
        antiAliasing: 'off' as const,
      }
      const settings = {
        ...vintageDefaults,
        shadows,
        bloom: false,
        sun: { sunKey: 'day', direction3D: direction, colour: [1, 1, 1] as const, strength: 0.7 },
      }
      const nodes = retro
        ? vintageNodes(owner, settings, { meshes: [...meshes, wall] }, passes, true)
        : physicalNodes(
            owner,
            passes,
            {
              splatLod: vintageDefaults.splatLod,
              sun: { direction: { ...direction, z: -1 }, lux: 60000 },
              film: { jitter: false },
            },
            { meshes },
          )
      const graph = createRenderGraph3D(owner, nodes)
      try {
        const active = retro ? camera : { ...camera, projection: { type: 'perspective' as const, fieldOfView: 30 } }
        view.draws.projection.set(
          projection(active, [width, height], { left: 0, top: 0, right: width, bottom: height }),
        )
        const draw = async () => {
          graph.run({ ...view, camera: active })
          return owner.read(targets.get('screen'))
        }
        const first = await draw()
        const second = await draw()
        const trace = graph.trace().map(({ node, skipped, reason, cpuMilliseconds, gpuMilliseconds }) => ({
          node,
          reason,
          skipped,
          cpuMilliseconds,
          gpuMilliseconds,
        }))
        let error = 0
        if (retro && ambientOcclusion === 'half') {
          const occlusion = await owner.read(targets.get('occlusion'))
          if (occlusion.some((value, index) => index % 4 === 1 && value !== 255)) throw Error('Retro contact shadow')
          error = finishError(
            await owner.read(targets.get('colour')),
            await owner.read(targets.get('finished')),
            occlusion,
          )
        }
        return { error, pixels: Array.from(first), repeat: first.every((v, i) => v === second[i]), trace }
      } finally {
        graph.destroy()
      }
    }
    return {
      gpu: owner.gpu.name,
      backend: owner.gpu.api,
      off: await capture(false, 'off', 0),
      on: await capture(false, 'off', 16),
      lit: await capture(true, 'off', 0, false),
      before: await capture(true, 'off', 0),
      after: await capture(true, 'half', 0),
      omitted: await capture(true, 'half', 16),
    }
  })
