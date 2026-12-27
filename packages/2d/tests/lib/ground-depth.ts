import type { ShaderSource } from '@automataframework/core/render'
import { attribute, varying, vec4 } from 'three/tsl'
import { BufferGeometry, Float32BufferAttribute, Mesh, OrthographicCamera } from 'three/webgpu'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'

const proof: ShaderSource = {
  name: 'ground depth proof',
  features: [],
  parameters: [],
  inputs: [],
  build() {
    const point = attribute<'vec3'>('position', 'vec3')
    const strength = varying(point.z)
    return { position: vec4(point.xy, 0, 1), colour: vec4(0, 0, 0, strength), depth: strength.oneMinus() }
  },
}

const quad = (left: number, right: number, strength: number) =>
  [left, right, left, left, right, right].flatMap((x, index) => [x, [2, 3, 5].includes(index) ? 1 : -1, strength])

export function overlap(api: Api) {
  return withOwner(api, async (owner) => {
    const { renderer } = owner
    const slot = owner.renderTexture('slot', { width: 3, height: 2, depth: true, colour: 'rgba8unorm' })
    const geometry = new BufferGeometry()
    const mesh = new Mesh(geometry, owner.programs.program(proof).material)
    mesh.frustumCulled = false
    const weak = quad(-1, 1 / 3, 0.2)
    const strong = quad(-1 / 3, 1, 0.35)
    const rows = []
    try {
      for (const positions of [
        [...weak, ...strong],
        [...strong, ...weak],
      ]) {
        geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
        renderer.setRenderTarget(slot.target)
        renderer.render(mesh, new OrthographicCamera())
        renderer.setRenderTarget(null)
        // oxlint-disable-next-line no-await-in-loop -- read the first draw order before replacing it
        rows.push(Array.from((await slot.read()).slice(0, 12)))
      }
      return { api: owner.gpu.api, rows }
    } finally {
      geometry.dispose()
      slot.destroy()
    }
  })
}
