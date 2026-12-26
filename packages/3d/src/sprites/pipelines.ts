import type { QuadOptions } from '@automataframework/core'
import { pipelineEntry, type PipelineEntry, type ShaderSource } from '@automataframework/core/render'

function variant(entry: PipelineEntry, shader: ShaderSource, sprite: QuadOptions) {
  const features = entry.choice?.features ?? []
  const depth = features.includes('DEPTH_ONLY')
  const raw = sprite.shading === 'raw'
  if (raw && shader.name !== 'plain sprite') return
  if (depth && (!sprite.castsShadow || sprite.cutout === 0)) return
  const flags = [...features]
  if (sprite.filter === 'linear') flags.push('LINEAR')
  if (!depth && sprite.shading === 'unlit') flags.push('UNLIT')
  if (raw) flags.push('RAW')
  const blend = sprite.cutout === 0 && !raw
  if (blend && shader.name === 'plain sprite') flags.push('FADED')
  return pipelineEntry(shader, {
    ...entry,
    geometry: 'sprite2D',
    choice: { ...entry.choice, features: flags },
    ...(raw && {
      targets: ['rgba8unorm'],
      state: { blend: 'premultiplied', depth: { test: false, write: false } },
    }),
    ...(blend && {
      targets: shader.name === 'plain sprite' ? entry.targets.slice(0, 1) : [entry.targets[0]!, 'depth24plus'],
      state:
        shader.name === 'plain sprite'
          ? { blend: 'premultiplied', depth: { test: false, write: false } }
          : { blend: 'over', depth: { test: true, write: false } },
    }),
  })
}
export function spritePipelines(
  entry: PipelineEntry,
  sources: readonly ShaderSource[],
  sprites: readonly QuadOptions[],
) {
  if (!sprites.length || !entry.source.endsWith(' mesh') || entry.choice?.features?.includes('SKINNED')) return []
  const shader = sources.find((item) => item.name === entry.source.replace(/ mesh$/, ' sprite'))
  if (!shader) return []
  return sprites.flatMap((sprite) => variant(entry, shader, sprite) ?? [])
}
