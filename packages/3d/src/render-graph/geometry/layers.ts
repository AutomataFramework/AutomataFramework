import { attachment } from '../../geometry/attachment.ts'
import { baseColour, type Material } from '../../materials/material.ts'
import type { BuiltMesh, BuiltScene } from '../../built-scene/types.ts'
import type { TextureSource } from '../../geometry/batches.ts'

type Files = NonNullable<BuiltScene['surfaces']>
const conditions = { pristine: [0, 0, 0], weathered: [0.25, 0.4, 0.2], worn: [0.85, 0.6, 0.35] } as const
export function weatherAmounts(file: Material, mesh: BuiltMesh) {
  if (!file.weather && !(file.layers?.length && mesh.condition)) return
  const [wear, dirt, growth] = conditions[mesh.condition ?? 'pristine']
  const values = [file.weather?.wear ?? wear, file.weather?.dirt ?? dirt, file.weather?.growth ?? growth]
  return values.some(Boolean) ? values : undefined
}

export const surfaceFinishes = attachment<Float32Array, ReturnType<typeof surfaceFinish>>()
export function surfaceFinish(file: Material, mesh: BuiltMesh, files?: Files) {
  const weather = weatherAmounts(file, mesh)
  const layers = file.layers ?? []
  const masks: (TextureSource | undefined)[] = []
  const values = layers.length ? new Float32Array(24) : undefined
  for (const [index, { material, mask }] of layers.entries()) {
    const layer = files?.materials[material]
    if (!layer) throw Error('Missing layer material "' + material + '".')
    if (typeof mask === 'object') {
      const image = files?.pictures[mask.map]
      if (!image) throw Error('Missing layer mask "' + mask.map + '".')
      masks[index] = image
    }
    values!.set(
      [
        ...baseColour(layer),
        layer.roughness,
        layer.metallic,
        Number(mask === 'vertex'),
        Number(mask === 'height'),
        Number(mask === 'slope'),
      ],
      index * 8,
    )
  }
  const vertex = layers.some((layer) => layer.mask === 'vertex')
    ? Float32Array.from(mesh.sky, (_, index) => (mesh.paintedLight?.[index * 3] ?? 0) / 255)
    : undefined
  return { file, weather, masks, values, vertex }
}
