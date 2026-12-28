import { programGeometry } from '@automataframework/core/render'
import { attribute, texture, varying, vec4 } from 'three/tsl'
import {
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  Mesh,
  NodeMaterial,
  OrthographicCamera,
  RenderTarget,
  RGBAFormat,
  Scene,
  WebGPURenderer,
} from 'three/webgpu'
import { splatRows } from '../../../src/shaders/shared/splat-rows.ts'

export async function readOrder(forceWebGL: boolean) {
  const renderer = new WebGPURenderer({ forceWebGL })
  await renderer.init()
  const target = new RenderTarget(1, 1)
  const geometry = programGeometry('splat')
  const indices = new InstancedBufferAttribute(new Uint32Array([1]), 1)
  geometry.setAttribute('order', indices)
  const pixels = new Float32Array(32)
  pixels.set([1, 0, 0, 1], 12)
  pixels.set([0, 0, 1, 1], 28)
  const rows = new DataTexture(pixels, 4, 2, RGBAFormat, FloatType)
  rows.needsUpdate = true
  const material = new NodeMaterial()
  const point = splatRows(texture(rows))
  material.vertexNode = vec4(attribute<'vec3'>('position', 'vec3').add(point.centre), 1)
  material.fragmentNode = varying(point.tint)
  const scene = new Scene()
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  scene.add(mesh)
  const camera = new OrthographicCamera()
  renderer.setRenderTarget(target)
  async function sample() {
    renderer.render(scene, camera)
    return Array.from(await renderer.readRenderTargetPixelsAsync(target, 0, 0, 1, 1)).slice(0, 4)
  }
  try {
    const blue = await sample()
    indices.setX(0, 0)
    indices.needsUpdate = true
    return { webgpu: 'isWebGPUBackend' in renderer.backend, blue, red: await sample() }
  } finally {
    geometry.dispose()
    material.dispose()
    target.dispose()
    rows.dispose()
    renderer.dispose()
  }
}
