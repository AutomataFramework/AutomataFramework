import { DataUtils } from 'three/webgpu'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { vintage, modern } from '../../src/look.ts'
import { courtyard, picture, width, height } from './courtyard.ts'
export { effects } from './post-effects.ts'

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { graph, selection, problems, readHalf, matrix, solid, shot, orphaned } = await courtyard(owner)
    graph.sync(selection, 'medium')
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['retro', 'physical', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        const baseline = preset.passes.medium.post
        for (const post of [baseline, baseline === 'film' ? 'screen' : 'film', baseline] as const) {
          const film = lighting !== 'physical' && post === 'film'
          const medium = {
            ...preset.passes.medium,
            post,
            ...(lighting === 'physical' &&
              post === 'screen' && { bloomKeys: { brightness: [0.8, 1], warmth: [-1, -1] } as const }),
            ...(film && {
              hdr: true,
              exposure: 'reduction' as const,
              antiAliasing: 'temporal' as const,
              contactShadows: 4 as const,
            }),
          }
          selection.setLook3D({
            ...preset,
            lighting,
            gridLines: 0,
            passes: { ...preset.passes, medium },
            toneMap: film ? 'ACES' : preset.toneMap,
          })
          for (let i = 0; i < 2; i++)
            graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          const colour = owner.targets.get('colour')
          // oxlint-disable-next-line no-await-in-loop -- read before changing the graph on this owner.
          const pixels = await graph.readScreen()
          let highlights = 0,
            sunlit = 0,
            darkened = 0
          if (colour.description.format === 'rgba16float') {
            // oxlint-disable-next-line no-await-in-loop -- inspect the live float target before the next switch.
            const half = await readHalf('colour')
            for (const word of half) {
              if ((word & 0x7c00) === 0x7c00) throw Error('Non-finite HDR sample')
              if (word > 0x3c00 && word < 0x7c00) highlights++
            }
            if (film) {
              // oxlint-disable-next-line no-await-in-loop -- inspect the same frame before and after contact shadows.
              const [normal, copy] = await Promise.all([readHalf('normal'), readHalf('copy')])
              for (let i = 0; i < normal.length; i += 4) {
                // packLight stores the low bits of sun share in alpha and the high bits above each normal byte.
                const alpha = DataUtils.fromHalfFloat(normal[i + 3]!)
                const high = DataUtils.fromHalfFloat(Math.max(normal[i]!, normal[i + 1]!, normal[i + 2]!))
                if (alpha === 0 || (alpha === 1 && high < 256)) continue
                sunlit++
                if (copy[i]! < half[i]!) darkened++
              }
            }
          }
          if (api === 'webgl2') {
            const context = owner.renderer.getContext() as unknown as WebGL2RenderingContext
            if (context.isContextLost() || context.getError() !== context.NO_ERROR) problems.push('WebGL error')
          }
          results.push({
            lighting,
            post,
            format: colour.description.format,
            highlights,
            sunlit,
            darkened,
            ...picture(pixels),
            nodes: graph
              .trace()
              .filter((row) => !row.skipped)
              .map((row) => row.node),
            orphaned: orphaned(),
          })
        }
      }
      return { api: owner.gpu.api, problems, results }
    } finally {
      graph.controls.close()
    }
  })
