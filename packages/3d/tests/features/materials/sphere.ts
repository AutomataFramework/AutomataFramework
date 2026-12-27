import { Mesh, Scene, SphereGeometry, type Node } from 'three/webgpu'
import { expression, vec3, vec4, float } from 'three/tsl'
import { shader } from '@automataframework/core'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { frame } from '../render-graph/frame.ts'
import { renderView3D } from '../../../src/render-graph/execution/graph.ts'
import { materialBinder } from '../../../src/material-draw/bind.ts'
import { module3D, plainLook, material as sceneMaterial, type Light } from '../../../src/index.ts'
import inkFile from '../../../../../docs/examples/ink.json' with { type: 'json' }
import clayFile from '../../../../../docs/examples/blue-clay.json' with { type: 'json' }

const ink: ShaderSource = {
  name: 'studio/ink',
  features: [],
  parameters: [],
  inputs: [
    { name: 'ink', type: 'vec3' },
    { name: 'strength', type: 'f32' },
  ],
  build: ({ input }) => ({
    colour: vec4(vec3(input('ink') as Node<'vec3'>).mul(float(input('strength') as Node<'float'>)), 1),
  }),
}
const bad: ShaderSource = {
  ...ink,
  name: 'studio/broken',
  build: () => ({ colour: vec4(expression('missingValue', 'float') as never, 0, 0, 1) }),
}
const thrown: ShaderSource = {
  ...ink,
  name: 'studio/throw',
  build() {
    throw Error('no ink')
  },
}
const sun: Extract<Light, { type: 'sun' }> = {
  type: 'sun',
  id: 'sun',
  colour: '#ffffff',
  lux: 65000,
  ambient: 0.12,
  direction3D: { x: 0.6, y: 0, z: 0.8 },
  retro: { strength: 0.65 },
}
const size = 48
async function draw(owner: RenderOwner) {
  const { programs } = owner
  const options = module3D({ looks: [plainLook()], shaders: [ink, bad, thrown] })
  const file = shader.schema.parse(inkFile)
  const bind = materialBinder(owner, options.shaders, [
    file,
    { ...file, id: 'broken', source: bad.name },
    { ...file, id: 'throw', source: thrown.name },
  ])
  const geometry = new SphereGeometry(1, 256, 128)
  // Align the projected mesh with SwiftShader's four fractional raster bits, then lift each vertex back onto the sphere.
  const snap = (value: number) => Math.round(value * size * 8) / (size * 8)
  const position = geometry.getAttribute('position')
  for (let index = 0; index < position.count; index++) {
    const x = snap(position.getX(index)),
      y = snap(position.getY(index))
    const z = Math.sign(position.getZ(index)) * Math.sqrt(Math.max(0, 1 - x * x - y * y))
    position.setXYZ(index, x, y, z)
    geometry.getAttribute('normal').setXYZ(index, x, y, z)
  }
  geometry.name = 'mesh'
  geometry.setAttribute('coordinates', geometry.getAttribute('uv'))
  const mesh = new Mesh(geometry, programs.program(ink).material)
  const scene = new Scene().add(mesh)
  const target = owner.renderTexture('sphere', { width: size, height: size, colour: 'rgba8unorm', depth: true })
  const map = owner.texture('paint', { width: 1, height: 1, format: 'rgba8unorm', use: ['read'] })
  map.write(new Uint8Array([100, 150, 200, 255]))
  const view = frame(size, size)
  const eye = view.camera.position3D
  const clay = sceneMaterial.schema.parse(clayFile)
  async function render(look: 'vintage' | 'modern', source?: string, paint = false) {
    const material = {
      ...clay,
      ...(source && { shader: source }),
      params: { strength: 0.8 },
      maps: paint ? { colour: 'paint' } : {},
    }
    const binding = await bind(mesh, { material, look, sun, eye, pictures: { paint: map } })
    binding.update()
    renderView3D(owner, target, { frame: view, pass: { name: 'sphere', scene, clear: [0, 0, 0, 0] } })
    const pixels = Array.from(await target.read())
    return { pixels, error: binding.program.error }
  }
  const vintage = await render('vintage')
  const modern = await render('modern')
  const custom = await render('modern', 'ink')
  const retro = await render('vintage', undefined, true)
  const recovered = await render('vintage', 'broken', true)
  const standard = await render('modern', undefined, true)
  const fallback = await render('modern', 'broken', true)
  const again = await render('modern', 'broken', true)
  const rejected = await render('modern', 'throw', true)
  geometry.dispose()
  map.destroy()
  target.destroy()
  return {
    api: owner.gpu.api,
    gpu: owner.gpu.name,
    vintage,
    modern,
    custom,
    retro,
    recovered,
    standard,
    fallback,
    again,
    rejected,
  }
}
export const sphere = (api: Api) => withOwner(api, draw)
