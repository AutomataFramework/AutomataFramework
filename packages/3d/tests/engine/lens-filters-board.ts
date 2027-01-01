import { assetDigest } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { chromaticAberrationFilter, lensFlareFilter } from '../../src/index.ts'
import { modern, vintage } from '../../src/look.ts'
import { manifest } from '../lib/blockout/game.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

const modes = [
  'off',
  'aberration-zero',
  'aberration',
  'aberration-safe',
  'flare-zero',
  'flare',
  'deband-off',
  'deband-light',
  'deband-strong',
  'aa-off',
  'aa-edges',
] as const

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const filters = await Promise.all(
      [chromaticAberrationFilter(), lensFlareFilter()].map((filter) => filter.open!(manifest, async () => new Blob())),
    )
    const { graph, selection, problems, matrix, solid, shot } = await courtyard(owner, undefined, undefined, filters)
    graph.sync(selection, 'medium')
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const mode of modes) {
          const medium = {
            ...preset.passes.medium,
            antiAliasing: mode === 'aa-edges' ? ('edges' as const) : ('off' as const),
            exposure: 'off' as const,
            resolutionScale: 1,
          }
          const name = mode.startsWith('aberration')
            ? 'chromaticAberration'
            : mode.startsWith('flare')
              ? 'lensFlare'
              : ''
          const settings = mode.startsWith('deband-') ? { deband: mode.slice(7) } : {}
          selection.frame('medium', mode === 'aberration-safe')
          selection.setLook3D({
            ...preset,
            lighting,
            gridLines: 0,
            passes: { ...preset.passes, medium },
            filters: [
              { name: 'grade', id: 'grade', on: true, settings },
              ...(name ? [{ name, id: 'lens', on: true, settings: { strength: mode.endsWith('-zero') ? 0 : 1 } }] : []),
            ],
          })
          const draw = () =>
            graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          draw()
          // The edge lookup images decode asynchronously after graph construction.
          if (mode === 'aa-edges') {
            // oxlint-disable-next-line no-await-in-loop -- finish the first draw before sampling the lookup textures.
            await graph.readScreen()
            draw()
          }
          // oxlint-disable-next-line no-await-in-loop -- read the current graph before changing its settings.
          const bytes = await graph.readScreen()
          const nodes = graph
            .trace()
            .filter((row) => !row.skipped)
            .map((row) => row.node)
          results.push({ lighting, mode, presented: assetDigest(bytes), png: picture(bytes).png, nodes })
        }
      }
    } finally {
      graph.controls.close()
    }
    await owner.destroy()
    return { api: owner.gpu.api, problems, results, released: owner.bytes(), width, height }
  })
