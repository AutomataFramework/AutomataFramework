import { uniform } from 'three/tsl'
import { NodeMaterial, QuadMesh, Vector3, Vector4 } from 'three/webgpu'
import type { Atmosphere } from '../../appearance/types.ts'
import { gradientSky, type backdrop } from '../../shaders/sky/backdrop.ts'

export function skyMesh(nodes: ReturnType<typeof backdrop>) {
  const material = Object.assign(new NodeMaterial(), nodes, { depthWrite: false, name: 'sky-backdrop' })
  const mesh = new QuadMesh(material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return { mesh, material }
}

export function filmSky(outputs: string[], hdr: boolean) {
  const top = uniform(new Vector4())
  const horizon = uniform(new Vector3())
  const ground = uniform(new Vector3())
  return {
    ...skyMesh(gradientSky(top, horizon, ground, hdr, outputs)),
    update({ sky, lowSun }: Atmosphere) {
      top.value.set(...sky.top, (lowSun ?? 0) > 0 ? -1 : 0)
      horizon.value.fromArray(sky.horizon)
      ground.value.fromArray(sky.ground)
    },
  }
}
