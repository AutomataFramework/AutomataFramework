import { assetDigest } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { modern } from '../../src/look.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { graph, selection, problems, matrix, solid, shot } = await courtyard(owner)
    const results = []
    const sources = new Map<string, string[]>()
    const { _objects } = owner.renderer as unknown as {
      _objects: {
        _renderObjects: Set<{
          material: { name: string }
          getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
        }>
      }
    }
    const draw = () =>
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
    try {
      for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
        graph.sync(selection, tier)
        selection.frame(tier, false)
        const modes =
          tier === 'low' || tier === 'medium'
            ? (['baseline', 'off', 'spatial'] as const)
            : (['baseline', 'off', 'spatial', 'temporal'] as const)
        for (const mode of modes) {
          const settings = {
            ...modern.passes[tier],
            antiAliasing: 'off' as const,
            exposure: 'off' as const,
            resolutionScale: 0.75,
            ...(mode === 'baseline' ? {} : { upscale: mode }),
          }
          graph.controls.close(true)
          selection.setLook3D({ ...modern, gridLines: 0, filters: [], passes: { ...modern.passes, [tier]: settings } })
          graph.controls.resize(width, height)
          draw()
          const name = 'upscale-' + mode
          const temporal = mode === 'temporal'
          const hasHistory = () => owner.targets.hasHistory(name) && !!owner.targets.previous(name)
          const first = temporal && hasHistory()
          draw()
          const second = temporal && hasHistory()
          // oxlint-disable-next-line no-await-in-loop -- read before resizing or changing tiers.
          const bytes = await graph.readScreen()
          const nodes = graph
            .trace()
            .filter((row) => !row.skipped)
            .map((row) => row.node)
          const size = owner.targets.get('screen').description
          const output = picture(bytes)
          if (nodes.includes(name)) {
            for (const item of _objects['_renderObjects']) {
              const material = item.material.name
              if (material !== 'RenderPipeline' && !material.startsWith('FSR1_')) continue
              const { vertexShader, fragmentShader } = item.getNodeBuilderState()
              sources.set(fragmentShader, [material === 'RenderPipeline' ? name : material, vertexShader])
            }
          }
          const allocated = owner.bytes()
          if (temporal) {
            graph.controls.resize(width / 2, height / 2)
            draw()
          }
          results.push({
            tier,
            mode,
            nodes,
            first,
            second,
            resized: temporal && hasHistory(),
            input: [size.width, size.height],
            allocated,
            levels: output.levels,
            presented: assetDigest(bytes),
            png: output.png,
          })
        }
      }
    } finally {
      graph.controls.close()
    }
    const lines = await Promise.all(
      [...sources].map(async ([fragment, [name, vertex]]) => {
        const hashes = await Promise.all(
          [vertex, fragment].map(async (code) =>
            new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))).toHex(),
          ),
        )
        return [api, name, hashes.join(' ')].join(' | ')
      }),
    )
    await owner.destroy()
    return { api: owner.gpu.api, problems, results, lines: lines.toSorted(), released: owner.bytes(), width, height }
  })
