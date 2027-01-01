import type { RenderOwner } from '@automataframework/core/render'
import type { PassSettings } from '../appearance/types.ts'
import type { FrameLook3D } from '../look/adapter.ts'
import { cloudLayer } from './layer.ts'
import { scatteringSky } from '../sky/sky-node.ts'
import { skyCubes3D } from '../sky/gradient.ts'
import type { sunlight3D } from '../sky/sun.ts'

export function environmentSky(
  owner: RenderOwner,
  passes: PassSettings,
  linearSky: boolean,
  outputs: string[],
  readSun: () => ReturnType<typeof sunlight3D>,
  current?: () => FrameLook3D | undefined,
) {
  const { skyCubeSize } = passes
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
  function upload(sun: ReturnType<typeof sunlight3D>, target = sky, sample?: Parameters<typeof cube>[2]) {
    const gradient = cube(skyCubeSize, sun, sample)
    if (target !== sky) {
      if (gradient === previousGradient) return
      previousGradient = gradient
    }
    for (const { pixels, face, level } of gradient.faces)
      if (target === sky || level === 0) target.write(pixels, { layer: face, mipLevel: level })
  }
  const clouds = passes.clouds === 'off' ? undefined : cloudLayer(owner, passes.clouds)
  const input = () => {
    const look = current?.()
    return { look, scattering: look?.air.scattering, sun: readSun() }
  }
  const gradient =
    passes.sky === 'gradient'
      ? (target: typeof sky, sample?: Parameters<typeof cube>[2]) => upload(readSun(), target, sample)
      : undefined
  const scattering = clouds || !gradient ? scatteringSky(sky, linearSky, outputs, input, clouds, gradient) : undefined
  const refreshSky = scattering ? undefined : upload
  return { sky, scattering, refreshSky }
}
