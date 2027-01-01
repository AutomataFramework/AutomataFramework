import { attachment } from '../geometry/attachment.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { contentValue, type OpenStage } from '@automataframework/core'
import { material, type Material } from '../materials/material.ts'
import { channels } from '../materials/colour.ts'
import type { TextureSource } from '../geometry/batches.ts'

const originalTint = attachment<Float32Array, Float32Array>()
const picturesByMaterial = attachment<Material, TextureSource>()
export function tintDraw(uniforms: Float32Array, finish: Finish) {
  if (finish.file.nextPass) originalTint.set(uniforms, uniforms.slice(figureOffset.tint, figureOffset.owner))
  for (const [channel, value] of finish.tint.entries())
    uniforms[figureOffset.tint + channel] = uniforms[figureOffset.tint + channel]! * value
}
export function linkedSurface(original: Float32Array, file: Material) {
  const uniforms = original.slice()
  const tint = originalTint.get(original)
  uniforms.set(
    channels(file.colour).map((value, index) => value * (tint?.[index] ?? 1)),
    figureOffset.tint,
  )
  const picture = picturesByMaterial.get(file)
  return { uniforms, material: file.id, ...(picture && { picture }), ...(file.shading && { shading: file.shading }) }
}

type Options = Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>
export type Finish = {
  file: Material
  shading?: import('@automataframework/core').Shading | undefined
  custom: boolean
  opacity: number
  tint: readonly number[]
  picture?: TextureSource
}
export async function loadFinishes(
  { manifest, read }: Options,
  finishes: Map<string, Finish>,
  definitions?: ReadonlyMap<string, Material>,
  images = new Map<string, TextureSource>(),
) {
  const pictures = new Map<string, Promise<TextureSource>>()
  async function picture(name: string) {
    const asset = manifest.assets.find((entry) => entry.id === name)
    if (!asset) throw Error('Missing material image "' + name + '".')
    const blob = await read(asset.path)
    // Chromium cannot decode a vector image directly from a Blob with createImageBitmap.
    if (asset.path.toLowerCase().endsWith('.svg') || blob.type === 'image/svg+xml') {
      const image = new Image()
      image.src = URL.createObjectURL(blob.slice(0, blob.size, 'image/svg+xml'))
      try {
        await image.decode()
        return pixels(image)
      } finally {
        URL.revokeObjectURL(image.src)
      }
    }
    const bitmap = await createImageBitmap(blob, {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    })
    try {
      return pixels(bitmap)
    } finally {
      bitmap.close()
    }
  }
  for (const { id, kind } of manifest.assets) if (kind === 'image') pictures.set(id, picture(id))
  await Promise.all(
    [...pictures].map(async ([id, pending]) => {
      images.set(id, await pending)
    }),
  )
  await Promise.all(
    manifest.content.map(async (entry) => {
      if (entry.kind !== 'material3D') return
      const file =
        definitions?.get(entry.id) ?? contentValue(material, JSON.parse(await (await read(entry.path)).text()))
      const finish: Finish = {
        file,
        custom: !!(file.shader || file.nextPass || file.grow || file.depth || file.faces !== 'front'),
        shading: file.shading,
        opacity: file.opacity,
        tint: channels(file.colour),
      }
      const name = file.maps.colour
      if (name) {
        if (!pictures.has(name)) pictures.set(name, picture(name))
        finish.picture = await pictures.get(name)!
        picturesByMaterial.set(file, finish.picture)
      }
      finishes.set(entry.id, finish)
    }),
  )
}

function pixels(bitmap: ImageBitmap | HTMLImageElement) {
  const { width, height } = bitmap
  const context = new OffscreenCanvas(width, height).getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  return { width, height, bytes: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer) }
}
