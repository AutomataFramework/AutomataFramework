import { modernLook } from '../../../src/modern.ts'
import { vintageLook } from '../../../src/vintage.ts'
import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  restartSimulation,
} from '@automataframework/core'
import { module3D, plainLook, render } from '../../../src/index.ts'
import { screenNode } from '../../../src/render-graph/passes/screen.ts'
import { manifest } from '../../lib/blockout/game.ts'
import type { Node } from 'three/webgpu'
import { vec4 } from 'three/tsl'

export async function lifecycle() {
  const calls: string[] = []
  let reads = 0
  const screen = screenNode({
    name: 'probe',
    output: 'probe',
    inputs: {
      get intensity() {
        reads++
        return 1
      },
    },
    source: {
      name: 'probe',
      features: [],
      parameters: [],
      inputs: [{ name: 'intensity', type: 'f32' }],
      build: ({ input }) => ({ colour: vec4(input('intensity') as Node<'float'>) }),
    },
  })
  const node: typeof screen = {
    ...screen,
    after: ['present'],
    build(context) {
      calls.push('build')
      context.owner.targets.add('probe', { format: 'rgba8unorm' })
      return screen.build(context)
    },
    update(frame) {
      reads = 0
      screen.update!(frame)
      calls.push('reads ' + reads)
    },
    shutdown() {
      calls.push('shutdown')
    },
    destroy() {
      calls.push('destroy')
    },
  }
  const game = defineGame({
    modules: [module3D({ looks: [plainLook(), plainLook('second')], nodes: [node] })],
    start: () => ({}),
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  const renderer = await openRenderer(plan, {
    parent: document.body,
    canvas: document.createElement('canvas'),
    manifest,
    read: async () => new Blob(),
  })
  const stage = renderer.shared(render)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const draw = () => drawFrame(simulation, renderer)
  draw()
  stage.fit(480, 270)
  draw()
  stage.looks!.choose('second')
  draw()
  stage.looks!.setQuality('low')
  draw()
  const passes = structuredClone(stage.look().passes)
  passes.low.resolutionScale = 0.5
  stage.setLook({ passes })
  draw()
  renderer.shutdown()
  restartSimulation(simulation, { players: 1, seed: 2 })
  draw()
  renderer.destroy()
  renderer.destroy()
  return calls
}
export async function mixes() {
  const result = []
  for (const physical of [false, true]) {
    const look = physical ? modernLook() : vintageLook()
    const game = defineGame({ modules: [module3D({ looks: [look] })], start: () => ({}) })
    // oxlint-disable-next-line no-await-in-loop -- each game owns the canvas in turn
    const { plan, content } = await engineFor(game).build({ content: null })
    // oxlint-disable-next-line no-await-in-loop -- release each renderer before opening another
    const renderer = await openRenderer(plan, {
      parent: document.body,
      canvas: document.createElement('canvas'),
      manifest,
      read: async () => new Blob(),
    })
    const stage = renderer.shared(render)
    using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    const draw = () => drawFrame(simulation, renderer)
    stage.looks!.setQuality('low')
    stage.limitPixelRatio(1)
    stage.fit(320, 180)
    const passes = structuredClone(stage.look().passes)
    if (physical) stage.setLook({ edges: true })
    else {
      passes.low.ambientOcclusion = 'half'
      passes.low.contactShadows = 16
      stage.setLook({ passes })
    }
    draw()
    const trace = stage.trace3D()
    const lowered = stage.lowered()
    const dimensions = async () => {
      draw()
      const { width, height } = await stage.readTargets()
      return [width, height]
    }
    stage.setLook({ gridLines: 90 })
    // oxlint-disable-next-line no-await-in-loop -- read before the next resize
    const grid = await dimensions()
    stage.setLook({ gridLines: 0 })
    passes.low.resolutionScale = 0.75
    stage.setLook({ passes })
    // oxlint-disable-next-line no-await-in-loop -- read before the next resize
    const scaled = await dimensions()
    if (!physical) {
      stage.setLook('modern')
      draw()
    }
    result.push({
      trace,
      lowered,
      grid,
      scaled,
      lighting: stage.look().lighting,
      fallback: stage.lowered(),
      settings: stage.looks!.lowered!().map((entry) => entry.setting),
      drawn: stage.trace3D().some((row) => row.passes > 0),
    })
    renderer.destroy()
  }
  return result
}
