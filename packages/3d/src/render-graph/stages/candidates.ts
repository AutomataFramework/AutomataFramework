import { OrthographicCamera, PerspectiveCamera, type Node, type TextureNode } from 'three/webgpu'
import { mix, rtt, vec2, vec4 } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js'
import { traa } from 'three/addons/tsl/display/TRAANode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import type { RenderNode } from '../types.ts'
import type { Screen } from '../passes/screen.ts'

/** Each row still materializes its own picture. Internal library draws count towards that row. */
export function candidate(screen: Pick<Screen, 'name' | 'output' | 'inputs'>, levels: number): RenderNode {
  const { name, output, inputs } = screen
  const camera = new PerspectiveCamera()
  const ortho = new OrthographicCamera()
  const resources: Node[] = []
  function keep<Value extends Node>(node: Value) {
    resources.push(node)
    return node
  }
  return {
    name,
    reads: Object.values(inputs).filter((value) => typeof value === 'string'),
    writes: [output],
    build({ owner, read }) {
      const { width, height } = owner.targets
      const image = (key: string) => read(String(inputs[key])) as TextureNode
      camera.coordinateSystem = owner.renderer.coordinateSystem
      camera.aspect = width / height
      function effect() {
        if (name === 'ambient-occlusion') {
          const channels = image('normals')
          const normal = inputs.sun ? channels.mod(256).div(255) : channels
          const normals = keep(rtt(normal.mul(2).sub(1), width, height))
          const node = keep(ao(image('depth'), normals, camera))
          node.resolutionScale = owner.targets.get(output).description.width / width
          const size = node.setSize.bind(node)
          node.setSize = () => size(width, height)
          return vec4(node.getTextureNode().r, 1, image('depth').r, 1)
        }
        const source = image('image')
        if (name === 'temporal-aa') {
          // TRAA needs a pass texture or a half-float RTT to seed its history.
          return keep(traa(keep(rtt(source, width, height)), image('depth'), image('velocity'), camera))
        }
        if (name === 'blur-x' || name === 'blur-y') {
          const direction = name === 'blur-x' ? vec2(1, 0) : vec2(0, 1)
          const blur = keep(gaussianBlur(source, direction, 1))
          return vec4(blur.getTextureNode().r, source.g, source.b, 1)
        }
        if (name === 'bloom-down-1') {
          const chain = keep(bloom(source, 1, 0, 0.8))
          // r188 always allocates five internal mips. Suppress unused bands and keep all five nonempty.
          chain.bloomTintColors.slice(levels).forEach((colour) => colour.setScalar(0))
          const size = chain.setSize.bind(chain)
          chain.setSize = () => size(Math.max(32, width), Math.max(32, height))
          return chain
        }
        if (name.startsWith('bloom-down-')) return keep(gaussianBlur(source, null, 1))
        if (name.startsWith('bloom-up-')) return mix(image('detail'), source, 0.84)
        throw Error('No library candidate for ' + name)
      }
      return { [output]: effect() }
    },
    update(frame) {
      const { near, far, projection, position3D, target3D, up3D = { x: 0, y: 1, z: 0 } } = frame.camera
      camera.position.copy(position3D)
      camera.up.copy(up3D)
      camera.lookAt(target3D.x, target3D.y, target3D.z)
      camera.updateMatrixWorld()
      camera.near = near
      camera.far = far
      if (projection.type === 'perspective') camera.fov = projection.fieldOfView
      if (projection.type === 'orthographic') {
        const half = projection.height / 2
        Object.assign(ortho, {
          top: half,
          bottom: -half,
          left: -half * camera.aspect,
          right: half * camera.aspect,
          near,
          far,
          coordinateSystem: camera.coordinateSystem,
        })
        ortho.updateProjectionMatrix()
        camera.projectionMatrix.copy(ortho.projectionMatrix)
        camera.projectionMatrixInverse.copy(ortho.projectionMatrixInverse)
      } else camera.updateProjectionMatrix()
    },
    destroy() {
      for (const resource of resources.toReversed()) resource.dispose()
    },
  }
}
