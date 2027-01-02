import { uniform, vec4 } from 'three/tsl'
import { filterRunner, lcdFilter, openRenderOwner, type ScreenFilter } from '@automataframework/core/render'
import { screenFilters } from '../../../src/filters/nodes.ts'
import { qualityPresets } from '../../../src/look/appearance-settings.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { frame } from './frame.ts'

export async function history(api: 'webgl2' | 'webgpu') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  const { targets } = owner
  const observed: number[][] = []
  const filter: ScreenFilter = {
    ...lcdFilter,
    name: 'delay',
    space: 'upscale',
    filter: 'nearest',
    historySource: 'input',
    uniforms(settings, view) {
      observed.push([view.width, view.height, view.nativeWidth!, view.nativeHeight!, Number(view.historyReset)])
      return lcdFilter.uniforms(settings, view)
    },
  }
  const entries = [{ id: filter.name, name: filter.name, on: true, settings: { mask: 0, grid: 0, persistence: 1 } }]
  const display = { width: 16, height: 8 }
  const runner = filterRunner(owner, [filter], entries)
  targets.resize(4, 2)
  targets.add('screen', { format: 'rgba8unorm' })
  const red = uniform(0)
  let tick = 0
  const effects = screenFilters(
    owner,
    [filter],
    entries,
    undefined,
    () => tick,
    qualityPresets.low,
    undefined,
    undefined,
    undefined,
    [],
    display,
  )
  const graph = createRenderGraph3D(owner, [
    { name: 'paint', reads: [], writes: ['screen'], build: () => ({ screen: vec4(red, 0, 0, 1) }) },
    ...effects.nodes,
  ])
  const samples: number[][] = []
  async function draw(value: number, historyReset = false) {
    tick++
    red.value = value / 255
    const view = { ...frame(display.width, display.height), historyReset }
    graph.run(view)
    const output = runner.draw(targets.get('screen'), view, { lessMotion: false, lessFlashing: false })
    const graphPixels = await owner.read(targets.get(effects.output()))
    const runnerPixels = await owner.read(output)
    samples.push([graphPixels[0]!, runnerPixels[0]!])
  }
  let remaining
  try {
    await draw(32)
    await draw(64)
    await draw(96)
    await draw(128, true)
    await draw(160)
  } finally {
    graph.destroy()
    runner.destroy()
    targets.destroy()
    remaining = owner.bytes()
    await owner.destroy()
  }
  return { api: owner.gpu.api, observed, samples, remaining }
}
