import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js'
import { Color, PointLight, SpotLight, type Scene } from 'three/webgpu'
import type { LookLamp } from '../../../light/lamps.ts'
import type { RenderNode } from '../../types.ts'

export function clusterLamp(lamp: LookLamp) {
  const colour = new Color(...lamp.colour)
  const power = lamp.power.physical / (400 * Math.PI)
  const { x, y, z } = lamp.axis3D
  const light = x || y || z ? new SpotLight(colour, power, lamp.range) : new PointLight(colour, power, lamp.range)
  light.position.copy(lamp.position3D)
  if (light instanceof SpotLight) {
    light.angle = Math.acos(lamp.cone.outer)
    light.penumbra = light.angle > 0 ? 1 - Math.acos(lamp.cone.inner) / light.angle : 0
    light.target.position.copy(light.position).add(lamp.axis3D)
    light.target.updateMatrixWorld()
  }
  light.castShadow = lamp.shadow
  return light
}

/** Three builds and consumes its lists in the scene pass. It does not expose a world-space grid. */
export function clusteredCandidate(scene: Scene, lamps: readonly LookLamp[]) {
  const lighting = new ClusteredLighting(Math.max(1, lamps.length))
  const lights = lamps.map(clusterLamp)
  for (const light of lights) scene.add(light)
  const node: RenderNode = {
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
