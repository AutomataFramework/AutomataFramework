import { screenPass, targetWriter, type RenderOwner } from '@automataframework/core/render'
import { width, height } from './modern-screen.ts'
export function picture(
  owner: RenderOwner,
  name: string,
  values: number[],
  floating = false,
  size = { width, height },
) {
  const image = owner.texture(name, {
    ...size,
    format: floating ? 'rgba32float' : 'rgba8unorm',
    use: ['read'],
    filter: floating ? 'nearest' : 'linear',
  })
  image.write(floating ? Float32Array.from(values) : Uint8Array.from(values))
  return image
}
export function depthPicture(owner: RenderOwner, values: number[], size = { width, height }) {
  const image = picture(
    owner,
    'packed depth',
    values.flatMap((value) => {
      const z = Math.round(value * 0xffffff)
      return [z & 255, (z >> 8) & 255, z >> 16, 255]
    }),
    false,
    size,
  )
  const colour = owner.texture('colour', { ...size, format: 'rgba8unorm', use: ['read', 'target'] })
  const labels = owner.texture('owner', { ...size, format: 'rgba8unorm', use: ['read', 'target'] })
  const depth = owner.texture('depth', { ...size, format: 'depth24plus', use: ['read', 'target'] })
  const screen = screenPass(owner.renderer)
  screen.draw(owner.programs.program(targetWriter), owner.target([colour, labels], depth), {
    colour: image,
    owner: image,
    depth: image,
  })
  screen.destroy()
  return depth
}
