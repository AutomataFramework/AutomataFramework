import {
  programGeometry,
  screenPass,
  setInputs,
  type GpuTexture,
  type RenderOwner,
  type RenderTexture,
} from '@automataframework/core/render'
import { Mesh, OrthographicCamera, type InstancedBufferGeometry } from 'three/webgpu'
import type { PictureView } from '../../camera/projection.ts'
import type { started } from '../../renderer/renderer.ts'
import { shadowSlots } from './slots.ts'
import { receiver, hasReceiver } from './receiver.ts'
import type { Limits, Selection } from './frame.ts'
import { uniforms } from '../shaders/uniforms.ts'
import { lightShader2D } from '../shaders/light.ts'
import { radialShadowShader2D } from '../shaders/map.ts'

function shadowMap(owner: RenderOwner, caps: Limits) {
  const { renderer } = owner
  const width = caps.shadowMapWidth
  const height = Math.max(1, caps.maximumShadowLights)
  const strip = owner.texture('radial map', {
    width,
    height,
    format: 'depth24plus',
    filter: 'nearest',
    use: ['read', 'target'],
  })
  const target = owner.target([], strip)
  const size = Math.max(1, 3 * caps.maximumShadowLights * caps.maximumSegments)
  const ends = owner.buffer('radial ends', 'instance', new Float32Array(4 * size), 4)
  const rows = owner.buffer('radial rows', 'instance', new Float32Array(2 * size), 2)
  const geometry = programGeometry('sprite2D') as InstancedBufferGeometry
  geometry.setAttribute('axes', ends.attribute)
  geometry.setAttribute('region', rows.attribute)
  const camera = new OrthographicCamera()
  const mesh = new Mesh(geometry, owner.programs.program(radialShadowShader2D).material)
  mesh.frustumCulled = false
  setInputs(mesh, { rows: height })
  function fill(lights: Selection['rows']) {
    let index = 0
    for (const [row, { light, pieces }] of lights.entries()) {
      for (const { face, low, high, start, end } of pieces) {
        const left = face / 2 - 1
        ends.attribute.setXYZW(index, left + (2 * low) / width, left + (2 * high) / width, start, end)
        rows.attribute.setXY(index++, row, light.radius)
      }
    }
    geometry.instanceCount = index
    ends.attribute.needsUpdate = rows.attribute.needsUpdate = true
  }
  return {
    strip,
    draw(lights: Selection['rows']) {
      if (!lights.length) return
      fill(lights)
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try {
        if (geometry.instanceCount) renderer.render(mesh, camera)
        else renderer.clear()
      } finally {
        renderer.setRenderTarget(previous)
      }
    },
    destroy() {
      mesh.dispatchEvent({ type: 'dispose' })
      geometry.dispose()
      ends.destroy()
      rows.destroy()
      strip.destroy()
    },
  }
}

export function lightPass(stage: ReturnType<typeof started>, caps: Limits) {
  const {
    cards: { owner },
    pixelArt,
  } = stage
  const mask = receiver(stage)
  const map = shadowMap(owner, caps)
  const screen = screenPass(owner.renderer)
  const values = uniforms(caps, map.strip)
  let effects: ReturnType<typeof values.update>
  let output: RenderTexture | undefined
  let frame: Selection
  let ground: ReturnType<typeof shadowSlots> | undefined
  let lit = false
  return {
    prepare(next: Selection) {
      frame = next
      lit = hasReceiver(stage)
      if (frame.slots.length) (ground ??= shadowSlots(stage, map.strip)).prepare(frame)
      effects = values.update(frame)
    },
    before() {
      map.draw(frame.rows)
      if (frame.slots.length) ground!.draw(frame)
    },
    after(picture: GpuTexture, view: PictureView) {
      ground?.restore()
      if (!lit) return picture
      const { width, height } = picture.description
      if (output?.width !== width || output.height !== height) {
        output?.destroy()
        output = owner.renderTexture('lit stage', { width, height, colour: 'rgba8unorm' })
      }
      values.inputs.receivers = mask.draw(view, values.planes)
      values.inputs.picture = picture
      const features = pixelArt ? ['PIXEL_ART'] : []
      const { spot, soft, cones, filter } = effects
      if (spot) features.push('SPOT')
      if (soft) features.push('SOFT')
      const program = owner.programs.program(
        lightShader2D,
        { features, parameters: { lights: caps.maximumLights } },
        { depth: { test: false, write: false } },
      )
      screen.draw(program, output.target, { ...values.inputs, ...(spot && { cones }), ...(soft && { filter }) })
      return output.texture
    },
    destroy() {
      ground?.destroy()
      mask.destroy()
      map.destroy()
      output?.destroy()
      screen.destroy()
    },
  }
}
