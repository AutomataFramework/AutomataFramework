import type { QuadPicture, GpuTexture, RenderOwner } from '@automataframework/core/render'

export type Picture = QuadPicture & { alternate?: GpuTexture }

// Filtering belongs to the texture on both backends. Keep the other sampler only for pictures drawn both ways.
export function filtered(owner: RenderOwner, whole: Picture, cell: Picture, filter?: 'linear' | 'nearest'): Picture {
  if (!filter || filter === whole.atlas.description.filter) return cell
  if (!whole.alternate) {
    const { atlas } = whole
    whole.alternate = owner.texture(atlas.name, { ...atlas.description, filter })
    whole.alternate.write((atlas.texture.image as { data: Uint8Array<ArrayBuffer> }).data)
  }
  return { ...cell, atlas: whole.alternate }
}

export function upload(
  owner: RenderOwner,
  name: string,
  source: CanvasImageSource,
  filter: 'linear' | 'nearest',
  scale = 1,
): Picture {
  const width = 'displayWidth' in source ? source.displayWidth : Number(source.width)
  const height = 'displayHeight' in source ? source.displayHeight : Number(source.height)
  const canvas =
    source instanceof HTMLCanvasElement ? source : Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d')!
  if (canvas !== source) context.drawImage(source, 0, 0)
  const { data } = context.getImageData(0, 0, width, height)
  // Filter already weighted colours so a transparent texel cannot darken a neighbour.
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3]! / 255
    for (let channel = index; channel < index + 3; channel++) data[channel] = Math.round(data[channel]! * alpha)
  }
  const atlas = owner.texture(name, { width, height, format: 'rgba8unorm', filter, use: ['read'] })
  atlas.write(data)
  return { atlas, width: width / scale, height: height / scale, left: 0, share: 1 }
}

export function white(owner: RenderOwner): Picture {
  const atlas = owner.texture('white', { width: 1, height: 1, format: 'rgba8unorm', use: ['read'] })
  atlas.write(new Uint8Array([255, 255, 255, 255]))
  return { atlas, width: 1, height: 1, left: 0, share: 1 }
}
