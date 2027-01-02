import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { render, sample, width, height } from './layers-lobes-weathering-board.ts'

export function board(api: Api, name: 'skin' | 'eyes') {
  return withOwner(api, async (owner) => {
    const file = stockMaterial(name)
    const lobe = name === 'skin' ? 'subsurface' : 'transmission'
    const base = { ...file, [lobe]: 0 }
    async function compare(lighting: 'physical' | 'retro' | 'plain') {
      const before = await render(owner, lighting, base, true, true)
      const after = await render(owner, lighting, file, true, true)
      return { ...sample(lighting, after.bytes, before.bytes), omitted: after.omitted }
    }
    const results = [await compare('physical'), await compare('retro'), await compare('plain')]
    await owner.destroy()
    return { results, width, height, lobe, api: owner.gpu.api, released: owner.bytes() }
  })
}
