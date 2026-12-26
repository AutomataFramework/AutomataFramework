import { emitter } from '../emitters/schema.ts'
import { palette } from '../kinds/palette.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { shader, shaderKind } from './shader-file.ts'
import { pipelines } from './schema.ts'

export function moduleKinds(modules: readonly { offers?: { shaders?: readonly string[] } }[], kinds: ContentKind[]) {
  const sources = modules.flatMap((item) => item.offers?.shaders ?? [])
  const shared = new Set<ContentKind>()
  return kinds.flatMap((kind) => {
    // Clips depend on the engine. Check their name here and deduplicate only identical registrations.
    if (
      kind !== pipelines &&
      kind.name !== 'clip2D' &&
      kind.name !== 'animation2D' &&
      kind !== emitter &&
      kind !== palette &&
      kind !== shader
    )
      return [kind]
    if (shared.has(kind)) return []
    shared.add(kind)
    return [kind === shader ? shaderKind([...new Set(sources)]) : kind]
  })
}
