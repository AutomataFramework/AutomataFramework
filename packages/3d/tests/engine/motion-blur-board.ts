import { assetDigest, createSimulationHost } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { drawBox } from '../../src/draw/commands.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { modern, vintage } from '../../src/look.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import { courtyard, height, picture, width } from './courtyard.ts'
import { room } from './painted-board.ts'

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const scene = room('calibration', true)
    scene.built.meshes.splice(2)
    const { graph, selection, matrix, shot, problems, readHalf } = await courtyard(owner, undefined, scene)
    selection.frame('ultra', false)
    graph.sync(selection, 'ultra')
    graph.controls.resize(width, height)
    const results = []
    try {
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        async function capture(mode: string, motionBlur?: 'photo' | 'always' | 'off', shutter?: number) {
          selection.frame('ultra', mode === 'reduced')
          const temporal = mode.startsWith('temporal')
          const ultra = {
            ...preset.passes.low,
            ...(motionBlur && { motionBlur }),
            ...(temporal && { post: 'film' as const, hdr: true }),
            antiAliasing: temporal ? ('temporal' as const) : ('off' as const),
            resolutionScale: 1,
            bloom: 0,
          }
          selection.setLook3D({ ...preset, lighting, gridLines: 0, edges: false, passes: { ...preset.passes, ultra } })
          // Hold exposure constant as the shutter changes.
          const physical = shutter && { shutter, aperture: 8, sensitivity: 100 / (250 * shutter) }
          const camera = { ...shot, cutscene: mode === 'cutscene', ...(physical && { physical }) }
          const photo = mode === 'photo' ? { exposure: 0, filter: 'none' } : undefined
          function draw(x: number) {
            drawing.begin()
            drawBox(renderer, {
              owner: 777,
              position3D: { x, y: 1.7, z: 0 },
              scale3D: { x: 1.1, y: 2, z: 0.5 },
              color: '#ef5421',
            })
            const list = drawing.list(matrix, () => {})
            graph.draw(list, camera, { postSolid() {}, beforePresent() {} }, undefined, undefined, photo)
          }
          draw(mode === 'static' ? 0 : -0.55)
          draw(0)
          const bytes = await graph.readScreen()
          const native = mode === 'play' || mode === 'baseline' ? assetDigest((await graph.read()).colour) : undefined
          const trace = graph.trace().find(({ node }) => node === 'motion-blur')
          let invalid = 0
          if (trace?.draws && selection.passes().hdr) {
            const half = await readHalf('blurred')
            for (const channel of half) if ((channel & 0x7c00) === 0x7c00) invalid++
          }
          for (let index = 0; index < bytes.length; index += 4) {
            const red = bytes[index]!,
              green = bytes[index + 1]!,
              blue = bytes[index + 2]!
            if (!(red + green + blue) || (red === 255 && green === 0 && blue === 255)) invalid++
          }
          return {
            lighting,
            mode,
            presented: assetDigest(bytes),
            native,
            png: picture(bytes).png,
            invalid,
            allocated: owner.bytes(),
            draws: trace?.draws,
            reason: trace?.reason,
            effective: selection.passes().motionBlur,
          }
        }
        async function sequence() {
          return [
            await capture('baseline'),
            await capture('off', 'off'),
            await capture('play', 'photo'),
            await capture('photo', 'photo'),
            await capture('cutscene', 'photo'),
            await capture('moving', 'always'),
            await capture('static', 'always'),
            await capture('reduced', 'always'),
            await capture('temporal-off', 'off'),
            await capture('temporal', 'always'),
            await capture('reference', 'off', 1 / 30),
            await capture('slow', 'always', 1 / 30),
            await capture('fast', 'always', 1 / 500),
          ]
        }
        // oxlint-disable-next-line no-await-in-loop -- a look owns the current view until its last readback.
        results.push(...(await sequence()))
      }
    } finally {
      graph.controls.close()
    }
    await owner.destroy()
    return { api: owner.gpu.api, results, problems, released: owner.bytes() }
  })
