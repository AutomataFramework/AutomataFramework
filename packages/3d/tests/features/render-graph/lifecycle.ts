import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  restartSimulation,
} from '@automataframework/core'
import { module3D, plainLook3D, render3D } from '../../../src/index.ts'
import { screenNode } from '../../../src/render-graph/screen.ts'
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
    modules: [module3D({ looks: [plainLook3D(), plainLook3D('second')], nodes: [node] })],
    start: () => ({}),
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  const renderer = await openRenderer(plan, {
    parent: document.body,
    canvas: document.createElement('canvas'),
    manifest,
    read: async () => new Blob(),
  })
  const stage = renderer.shared(render3D)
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
