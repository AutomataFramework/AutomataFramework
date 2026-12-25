import { coreKinds, type Renderer } from '@automataframework/core'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { plainMesh } from '../../shaders/plain/mesh.ts'
import { plainScene } from '../../shaders/plain/scene.ts'
import { plainCard } from '../../shaders/plain/card.ts'
import { plainSplat } from '../../shaders/plain/splat.ts'
import recorded from './looks.json' with { type: 'json' }

export async function warmLooks(
  owner: RenderOwner,
  renderer: Renderer,
  lighting: readonly ShaderSource[],
  custom: readonly ShaderSource[],
) {
  const sources = [plainMesh, plainScene, plainCard, plainSplat, ...lighting, ...custom]
  owner.programs.add(sources)
  if (new URLSearchParams(globalThis.location?.search).has('cold')) return
  const manifest = coreKinds.pipelines.schema.parse(recorded)
  const builtin = manifest.entries.filter(
    (entry) =>
      sources.some((source) => source.name === entry.source) &&
      (owner.gpu.api === 'webgpu' ||
        (!entry.targets.some((format) => format.endsWith('float')) &&
          Number(entry.choice?.parameters?.lights ?? 4) <= 4)),
  )
  const entries = new Map([...builtin, ...(renderer.pipelines?.entries ?? [])].map((entry) => [entry.id, entry]))
  await owner.programs.warmPipelines({ ...manifest, entries: [...entries.values()] }, renderer.pipelineProgress)
}
