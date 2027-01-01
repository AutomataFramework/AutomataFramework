import type { RenderOwner } from '@automataframework/core/render'
import { shadowCount, type LookLamp } from '../../light/lamps.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { lightRows, lightLength, cascadeOffset } from '../../shaders/shared/shadows/layout.ts'
import { floatsPerRow } from '../../shaders/shared/layout.ts'
import { clipTransform, meshPool } from '../../figure-draw/render/geometry.ts'
import { cascade3D, depthView, pointView3D } from './matrices.ts'
import { shadowFlags, shadowNodes } from './atlas.ts'
import { skyCube } from '../sky/cube.ts'
import { Scene } from 'three/webgpu'
import type { FrameView3D, RenderNode } from '../types.ts'

export function receivers(
  owner: RenderOwner,
  settings: PassSettings,
  lamps: readonly LookLamp[],
  nodes: RenderNode[],
  water: boolean,
  cache?: (owner: RenderOwner, lights: Float32Array) => Parameters<typeof shadowNodes>[7],
) {
  const { shadowSize, shadowTaps, shadowCascades, shadowReach, localShadows, skyCubeSize } = settings
  const local = shadowCount(lamps, localShadows)
  const slots: LookLamp[] = []
  const lights = new Float32Array(lightLength(settings.lights) * floatsPerRow)
  const cube = water ? skyCube(owner, skyCubeSize) : undefined
  const pools: ReturnType<typeof meshPool>[] = []
  shadowNodes(
    owner,
    nodes,
    settings,
    local,
    'shadow',
    () => {
      const scene = new Scene()
      pools.push(meshPool(scene))
      return { scene }
    },
    1,
    cache?.(owner, lights),
  )
  const flags = shadowFlags(settings, pools.length, true)
  // The extra cascade rows would exceed the WebGL2 fragment uniform limit on skinned draws.
  const records = flags.includes('SHADOW_ATLAS')
    ? owner.texture('shadow lights', {
        width: lightRows.points.index,
        height: 1,
        format: 'rgba32float',
        filter: 'nearest',
        use: ['read'],
      })
    : undefined
  const bindings = () =>
    pools.length
      ? {
          shadow: owner.targets.get('shadow'),
          ...(records && { shadowLights: records }),
        }
      : {}
  let previous = ''
  return {
    slots,
    lights,
    pools,
    flags,
    depth(source: import('@automataframework/core/render').ShaderSource, features: string[], front: boolean) {
      return owner.programs.program(
        source,
        {
          features: [
            'RETRO',
            'DEPTH_ONLY',
            ...flags.filter((flag) => flag === 'SHADOW_ATLAS'),
            ...features.filter(
              (feature) => feature === 'INSTANCES' || feature === 'LINEAR' || feature === 'ORTHOGRAPHIC',
            ),
          ],
        },
        front ? { cull: 'back' } : {},
      )
    },
    bindings,
    sky: cube?.sky,
    destroy() {
      records?.destroy()
      cube?.destroy()
    },
    update({ camera }: FrameView3D, direction: Float32Array, tint: Float32Array, projection: Float32Array) {
      const sun = {
        x: direction[0]!,
        y: direction[1]!,
        z: direction[2]!,
        power: direction[3]!,
        colour: Array.from(tint.subarray(0, 3)),
        ambient: tint[3]!,
      }
      const eye = camera.position3D
      if (cube && settings.sky === 'gradient') {
        const key = JSON.stringify(sun)
        if (key !== previous) cube.upload(sun)
        previous = key
      }
      lights.set([sun.x, sun.y, sun.z], lightRows.sun.x)
      lights.set(
        sun.colour.map((value) => value * sun.power),
        lightRows.radiance.x,
      )
      lights.set([eye.x, eye.y, eye.z], lightRows.eye.x)
      lights.set([shadowCascades, shadowSize, Math.sqrt(shadowTaps), slots.length], lightRows.shadow.x)
      const views = pools.map((_, index) => {
        const face = index - shadowCascades
        let view
        if (face >= 0) {
          const lamp = slots[Math.floor(face / 6)]
          if (!lamp) return
          view = pointView3D(lamp, face % 6)
        } else if (settings.sunShadow === 'map') {
          lights.set(projection, cascadeOffset(index))
          view = depthView(projection)
        } else {
          const radius = shadowReach * 2 ** index
          lights[lightRows.radii.x + index] = radius
          view = cascade3D(camera.projection.type === 'orthographic' ? camera.target3D : eye, sun, radius, shadowSize)
          lights.set(view, cascadeOffset(index))
        }
        return clipTransform(view, owner.renderer.coordinateSystem)
      })
      records?.write(lights.subarray(0, lightRows.points.x))
      return views
    },
  }
}
