import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js'
import { Color, PointLight, SpotLight, type Scene } from 'three/webgpu'
import { lightColour, type Light3D } from '../../materials/light.ts'
import type { RenderNode3D } from '../types.ts'

type Lamp = Extract<Light3D, { type: 'point' | 'spot' }>

export function clusterLamp(lamp: Lamp) {
  const colour = new Color(...lightColour(lamp, 'modern'))
  const power = lamp.lumens / (400 * Math.PI)
  const light =
    lamp.type === 'point' ? new PointLight(colour, power, lamp.range) : new SpotLight(colour, power, lamp.range)
  light.position.copy(lamp.position3D)
  if (lamp.type === 'spot' && light instanceof SpotLight) {
    light.angle = Math.acos(lamp.cone.outer)
    light.penumbra = light.angle > 0 ? 1 - Math.acos(lamp.cone.inner) / light.angle : 0
    light.target.position.copy(light.position).add(lamp.direction3D)
    light.target.updateMatrixWorld()
  }
  light.castShadow = lamp.shadow ?? false
  return light
}

/** Three builds and consumes its lists in the scene pass. It does not expose a world-space grid. */
export function clusteredCandidate(scene: Scene, lamps: readonly Lamp[]) {
  const lighting = new ClusteredLighting(Math.max(1, lamps.length))
  const lights = lamps.map(clusterLamp)
  for (const light of lights) scene.add(light)
  const node: RenderNode3D = {
    name: 'light-clusters',
    reads: [],
    writes: ['colour', 'depth'],
    compute: 'optional',
    build(context) {
      return context.scene({ name: 'light-clusters', scene, lighting, clear: [0, 0, 0, 0] })
    },
    destroy() {
      for (const light of lights) {
        scene.remove(light)
        light.dispose()
      }
      lighting.dispose()
    },
  }
  return { node, lighting }
}
