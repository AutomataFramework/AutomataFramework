import type { InputValue, RenderOwner, ShaderSource, ShaderChoice } from '@automataframework/core/render'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { screenNode } from '../../../src/render-graph/passes/screen.ts'
import { frame } from './frame.ts'

export async function drawGraphScreen(
  owner: RenderOwner,
  source: ShaderSource,
  size: { width: number; height: number },
  options: { inputs: Record<string, InputValue>; choice?: ShaderChoice },
) {
  const output = 'result'
  owner.targets.destroy()
  owner.targets.resize(size.width, size.height)
  owner.targets.add(output, { format: 'rgba8unorm' })
  const graph = createRenderGraph3D(owner, [screenNode({ name: source.name, source, output, ...options })])
  graph.run(frame(size.width, size.height))
  const bytes = await owner.read(owner.targets.get(output))
  graph.destroy()
  return bytes
}
