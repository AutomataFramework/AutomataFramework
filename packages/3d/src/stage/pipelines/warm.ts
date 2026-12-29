import { spritePipelines } from '../../sprites/pipelines.ts'
import { plainSprite } from '../../shaders/plain/sprite.ts'
import { coreKinds, type Renderer, type Shading } from '@automataframework/core'
import { pipelineEntry, type RenderOwner, type ShaderSource } from '@automataframework/core/render'
import { plainMesh } from '../../shaders/plain/mesh.ts'
import { plainScene } from '../../shaders/plain/scene.ts'
import { plainCard } from '../../shaders/plain/card.ts'
import { plainSplat } from '../../shaders/plain/splat.ts'
import recorded from './looks.generated.json' with { type: 'json' }

export async function warmLooks(
  owner: RenderOwner,
  renderer: Renderer,
  lighting: readonly ShaderSource[],
  custom: readonly ShaderSource[],
  shading: ReadonlySet<Shading>,
  sprites: readonly import('@automataframework/core').QuadOptions[] = [],
) {
  const sources = [plainSprite, plainMesh, plainScene, plainCard, plainSplat, ...lighting, ...custom]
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
  const modes = []
  for (const entry of builtin) {
    const source = sources.find((item) => item.name === entry.source)!
    const features = entry.choice?.features ?? []
    modes.push(...spritePipelines(entry, sources, sprites))
    if (features.includes('DEPTH_ONLY')) continue
    if (shading.has('unlit') && source.features.includes('UNLIT')) {
      const choice = { ...entry.choice, features: [...features, 'UNLIT'] }
      modes.push(pipelineEntry(source, { ...entry, choice }))
      // The recorded Modern views contain only meshes. Splats use the same light limits and outputs.
      const splat = source.name === 'modern mesh' && lighting.find((item) => item.name === 'modern splat')
      if (splat) modes.push(pipelineEntry(splat, { ...entry, choice, geometry: 'skinnedSplat' }))
    }
    if (shading.has('raw') && source.features.includes('RAW'))
      modes.push(
        pipelineEntry(source, {
          geometry: entry.geometry,
          choice: { features: [...features, 'RAW'] },
          targets: ['rgba8unorm'],
          state: { blend: 'premultiplied', depth: { test: false, write: false } },
        }),
      )
  }
  const entries = new Map(
    [...builtin, ...modes, ...(renderer.pipelines?.entries ?? [])].map((entry) => [entry.id, entry]),
  )
  await owner.programs.warmPipelines({ ...manifest, entries: [...entries.values()] }, renderer.pipelineProgress)
}
