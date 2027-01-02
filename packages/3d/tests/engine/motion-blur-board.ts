import { assetDigest, createSimulationHost } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { drawBox } from '../../src/draw/commands.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { modern, vintage } from '../../src/look.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import { courtyard, height, picture, width } from './courtyard.ts'
import { room } from './painted-board.ts'

export const openSky = (api: Api) => board(api, true)
export const board = (api: Api, sky = false) =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const scene = room('calibration', true)
    scene.built.meshes.splice(sky ? 0 : 2)
    const { graph, selection, shot, problems, readHalf } = await courtyard(owner, undefined, scene)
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
            bloom: mode.startsWith('temporal-bloom') ? 3 : 0,
          }
          selection.setLook3D({ ...preset, lighting, gridLines: 0, edges: false, passes: { ...preset.passes, ultra } })
          // Hold exposure constant as the shutter changes.
          const physical = shutter && { shutter, aperture: 8, sensitivity: 100 / (250 * shutter) }
          const camera = { ...shot, cutscene: mode === 'cutscene', ...(physical && { physical }) }
          const photo = mode === 'photo' ? { exposure: 0, filter: 'none' } : undefined
          function draw(x: number, view = camera) {
            drawing.begin()
            drawBox(renderer, {
              owner: 777,
              position3D: { x, y: 1.7, z: 0 },
              scale3D: { x: 1.1, y: 2, z: 0.5 },
              color: '#ef5421',
            })
            const transform = projection(view, [width, height], { left: 0, top: 0, right: width, bottom: height })
            const list = drawing.list(transform, () => {})
            graph.draw(list, view, { postSolid() {}, beforePresent() {} }, undefined, undefined, photo)
          }
          if (mode === 'sky-camera')
            draw(0, { ...camera, position3D: { ...shot.position3D, x: 0.55 }, target3D: { ...shot.target3D, x: 0.55 } })
          else draw(mode === 'static' || (sky && mode !== 'sky-moving') ? 0 : -0.55)
          if (mode === 'sky-resize') {
            // Reallocate the targets without rebuilding the compiled graph.
            owner.targets.resize(width / 2, height / 2)
            owner.targets.resize(width, height)
          }
          draw(0)
          const bytes = await graph.readScreen()
          const native = mode === 'play' || mode === 'baseline' ? assetDigest((await graph.read()).colour) : undefined
          const passes = graph.trace()
          const trace = passes.find(({ node }) => node === 'motion-blur')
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
            hdr: selection.passes().hdr,
            chain: passes
              .filter(({ node }) => ['temporal-aa', 'motion-blur', 'bloom-down-1', 'composite'].includes(node))
              .map(({ node, draws }) => [node, draws]),
            reason: trace?.reason,
            effective: selection.passes().motionBlur,
          }
        }
        async function sequence() {
          if (sky)
            return [
              await capture('sky-baseline'),
              await capture('sky-static', 'always'),
              await capture('sky-resize', 'always'),
              await capture('sky-moving', 'always'),
              await capture('sky-camera', 'always'),
            ]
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
            await capture('temporal-bloom-off', 'off'),
            await capture('temporal-bloom-play', 'photo'),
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
