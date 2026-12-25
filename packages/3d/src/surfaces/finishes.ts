import { contentValue, type OpenStage } from '@automataframework/core'
import { material3D, type Material3D } from '../materials/material.ts'
import { channels } from '../materials/colour.ts'
import type { TextureSource3D } from '../geometry/batches.ts'

type Options = Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>
export type Finish = {
  shading?: import('@automataframework/core').Shading | undefined
  custom: boolean
  opacity: number
  tint: readonly number[]
  picture?: TextureSource3D
}
export async function loadFinishes(
  { manifest, read }: Options,
  finishes: Map<string, Finish>,
  definitions?: ReadonlyMap<string, Material3D>,
) {
  const pictures = new Map<string, Promise<TextureSource3D>>()
  async function picture(name: string) {
    const asset = manifest.assets.find((entry) => entry.id === name)
    if (!asset) throw Error('Missing material image "' + name + '".')
    const bitmap = await createImageBitmap(await read(asset.path), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    })
    try {
      const { width, height } = bitmap
      const context = new OffscreenCanvas(width, height).getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      return { width, height, bytes: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer) }
    } finally {
      bitmap.close()
    }
  }
  await Promise.all(
    manifest.content.map(async (entry) => {
      if (entry.kind !== 'material3D') return
      const file =
        definitions?.get(entry.id) ?? contentValue(material3D, JSON.parse(await (await read(entry.path)).text()))
      const finish: Finish = {
        custom: !!file.shader,
        shading: file.shading,
        opacity: file.opacity,
        tint: channels(file.colour),
      }
      const name = file.maps.colour
      if (name) {
        if (!pictures.has(name)) pictures.set(name, picture(name))
        finish.picture = await pictures.get(name)!
      }
      finishes.set(entry.id, finish)
    }),
  )
}
