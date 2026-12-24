import { unpackDepth, unpackOwner, type RenderOwner } from '@automataframework/core/render'
import { drawFigures3D } from '../../src/figure-draw/render/pass.ts'

export function figurePass(owner: RenderOwner, width: number, height: number) {
  const target = (name: string, format: 'depth24plus' | 'rgba8unorm') =>
    owner.texture(name, { width, height, format, use: ['read', 'target', 'copy'] })
  const colour = target('colour', 'rgba8unorm')
  const labels = target('owner', 'rgba8unorm')
  const depth = target('depth', 'depth24plus')
  return async (frame: Parameters<typeof drawFigures3D>[2]) => {
    drawFigures3D(owner, { colour, labels, depth }, frame)
    return {
      width,
      height,
      owner: unpackOwner(await owner.read(labels)),
      colour: await owner.read(colour),
      depth: unpackDepth(await owner.read(depth)),
    }
  }
}
