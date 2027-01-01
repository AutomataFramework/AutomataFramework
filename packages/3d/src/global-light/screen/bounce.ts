import { ssgi } from 'three/addons/tsl/display/SSGINode.js'
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js'
import { getNormalFromDepth, rtt, uniform, uv, vec4 } from 'three/tsl'
import { OrthographicCamera, PerspectiveCamera, type Node, type TextureNode } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import type { PassSettings } from '../../appearance/types.ts'
import type { RenderNode } from '../../render-graph/types.ts'

export function screenLight(
  owner: RenderOwner,
  passes: PassSettings | undefined,
  nodes: RenderNode[],
  image: string,
  orthographic = false,
) {
  if (passes?.globalLight !== 'screen' || owner.gpu.api !== 'webgpu') return image
  const output = 'indirect'
  owner.targets.add(output, { format: passes.hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  // The trace uses fov to size its sampling footprint even for a parallel lens.
  const camera = orthographic ? Object.assign(new OrthographicCamera(), { fov: 50 }) : new PerspectiveCamera()
  camera.coordinateSystem = owner.renderer.coordinateSystem
  const resources: Node[] = []
  nodes.push({
    name: 'global-light',
    reads: [image, 'depth'],
    writes: [output],
    build({ read }) {
      const { width, height } = owner.targets
      const source = read(image) as TextureNode
      const depth = read('depth') as TextureNode
      // View-space normals from depth keep the colour and picking attachments unchanged.
      const normal = rtt(
        vec4(getNormalFromDepth(uv(), depth, uniform(camera.projectionMatrixInverse)), 1),
        width,
        height,
      )
      resources.push(normal)
      const trace = ssgi(source, depth, normal, camera as PerspectiveCamera) as ReturnType<typeof ssgi> & {
        setSize(width: number, height: number): void
      }
      resources.push(trace)
      trace.sliceCount.value = 3
      trace.stepCount.value = 12
      trace.giIntensity.value = 2
      trace.useTemporalFiltering = false
      const size = trace.setSize.bind(trace)
      trace.setSize = () => size(width, height)
      const bounce = denoise(trace.getGINode(), { depth, normal, camera })
      resources.push(bounce)
      return { [output]: vec4(source.rgb.add(bounce.rgb), source.a) }
    },
    update({ camera: shot }) {
      const { width, height } = owner.targets
      const { near, far, projection } = shot
      const aspect = width / Math.max(1, height)
      camera.near = near
      camera.far = far
      if (camera instanceof OrthographicCamera && projection.type === 'orthographic') {
        const half = projection.height / 2
        Object.assign(camera, {
          left: -half * aspect,
          right: half * aspect,
          bottom: -half,
          top: half,
          fov: (2 * Math.atan(half) * 180) / Math.PI,
        })
      } else if (projection.type === 'perspective') Object.assign(camera, { aspect, fov: projection.fieldOfView })
      camera.updateProjectionMatrix()
    },
    destroy() {
      for (const resource of resources.splice(0).toReversed()) resource.dispose()
    },
  })
  return output
}
