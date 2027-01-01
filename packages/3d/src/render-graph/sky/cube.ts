import type { RenderOwner } from '@automataframework/core/render'
import { skyCubes3D } from '../../sky/gradient.ts'
import { attachment } from '../../geometry/attachment.ts'

type Resource = ReturnType<typeof createCube> & { users: number }
const resources = attachment<RenderOwner['targets'], Map<number, Resource>>()

export function skyCube(owner: RenderOwner, size: number) {
  const { targets } = owner
  const active = resources.get(targets) ?? new Map<number, Resource>()
  const cube = active.get(size) ?? { ...createCube(owner, size), users: 0 }
  resources.set(targets, active)
  active.set(size, cube)
  cube.users++
  let released = false
  return {
    sky: cube.sky,
    upload: cube.upload,
    destroy() {
      if (released) return
      released = true
      if (--cube.users) return
      active.delete(size)
      if (!active.size) resources.delete(targets)
      cube.sky.destroy()
    },
  }
}

function createCube(owner: RenderOwner, skyCubeSize: number) {
  const cube = skyCubes3D({})
  const sky = owner.texture('sky', {
    width: skyCubeSize,
    height: skyCubeSize,
    shape: 'cube',
    format: 'rgba8unorm',
    filter: 'linear',
    mipLevels: Math.log2(skyCubeSize) + 1,
    use: ['read'],
  })
  let previousGradient: ReturnType<typeof cube> | undefined
  function upload(sun: Parameters<typeof cube>[1], target = sky, sample?: Parameters<typeof cube>[2]) {
    const gradient = cube(skyCubeSize, sun, sample)
    if (target !== sky) {
      if (gradient === previousGradient) return
      previousGradient = gradient
    }
    for (const { pixels, face, level } of gradient.faces)
      if (target === sky || level === 0) target.write(pixels, { layer: face, mipLevel: level })
  }
  return { sky, upload }
}
