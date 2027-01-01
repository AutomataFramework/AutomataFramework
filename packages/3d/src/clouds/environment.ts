import type { RenderOwner } from '@automataframework/core/render'
import type { PassSettings } from '../appearance/types.ts'
import type { SkyLook } from '../sky/tables.ts'
import { cloudLayer } from './layer.ts'
import { scatteringSky } from '../sky/sky-node.ts'
import { skyCube } from '../render-graph/sky/cube.ts'
import type { sunlight3D } from '../sky/sun.ts'

export function environmentSky(
  owner: RenderOwner,
  passes: PassSettings,
  linearSky: boolean,
  outputs: string[],
  readSun: () => ReturnType<typeof sunlight3D>,
  current?: () => SkyLook | undefined,
) {
  const { sky, upload, destroy } = skyCube(owner, passes.skyCubeSize)
  const clouds = passes.clouds === 'off' ? undefined : cloudLayer(owner, passes.clouds)
  const input = () => {
    const look = current?.()
    return { look, scattering: look?.air.scattering, sun: readSun() }
  }
  const gradient =
    passes.sky === 'gradient'
      ? (target: typeof sky, sample?: Parameters<typeof upload>[2]) => upload(readSun(), target, sample)
      : undefined
  const scattering = clouds || !gradient ? scatteringSky(sky, linearSky, outputs, input, clouds, gradient) : undefined
  const refreshSky = scattering ? undefined : upload
  return { sky, scattering, refreshSky, destroy }
}
