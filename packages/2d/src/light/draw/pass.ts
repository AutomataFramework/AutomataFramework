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
import { receiver } from './receiver.ts'
import type { Limits, Selection } from './frame.ts'
import { capacity } from '../shaders/projection.ts'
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

function setCone(cones: Float32Array, offset: number, light: Selection['rows'][number]['light']) {
  if (light.type === 'point') {
    cones.set([0, 0, -1, 0], offset)
    return
  }
  const angle = (light.direction * Math.PI) / 180
  const inner = Math.fround(Math.cos((light.innerAngle * Math.PI) / 360))
  const outer = Math.fround(Math.cos((light.outerAngle * Math.PI) / 360))
  // A zero reciprocal marks hard cones, including angles equal at uniform precision.
  cones.set([Math.cos(angle), Math.sin(angle), outer, inner > outer ? 1 / (inner - outer) : 0], offset)
}

function uniforms(caps: Limits, strip: GpuTexture) {
  const faceWidth = caps.shadowMapWidth / 4
  const cones = new Float32Array(capacity * 4)
  const filter = new Float32Array([Math.floor(caps.softSamples / 2), caps.maximumPenumbra])
  const base = new Float32Array(3)
  const lamps = new Float32Array(capacity * 4)
  const colours = new Float32Array(capacity * 4)
  const planes: number[] = []
  const radial = new Float32Array(capacity * 4)
  const inputs = { base, lamps, colours, radial, faceWidth, strip, receivers: strip, picture: strip, count: 0 }
  return {
    inputs,
    planes,
    update({ drawn, rows, lowered }: Selection) {
      const spot = drawn.some((light) => light.type === 'spot')
      let soft = false
      base.fill(drawn.some((light) => light.type === 'ambient') ? 0 : 1)
      inputs.count = planes.length = 0
      for (const light of drawn) {
        const rgb = parseInt(light.colour.slice(1), 16)
        const strength = ((light.intensity ?? 1) * (light.gain ?? 1)) / 255
        const red = (rgb >> 16) * strength
        const green = ((rgb >> 8) & 255) * strength
        const blue = (rgb & 255) * strength
        if (!('radius' in light)) {
          base[0]! += red
          base[1]! += green
          base[2]! += blue
          continue
        }
        const row = rows.findIndex((item) => item.light === light)
        if (row >= 0 && light.radius > faceWidth / 2) lowered.push({ setting: light.id, reason: 'shadowMapWidth' })
        const index = inputs.count++
        const offset = index * 4
        lamps[offset] = light.x
        lamps[offset + 1] = light.y
        lamps[offset + 2] = light.radius
        lamps[offset + 3] = light.radius > 1 ? row : -1
        colours[offset] = red
        colours[offset + 1] = green
        colours[offset + 2] = blue
        colours[offset + 3] = light.falloff === 'none' ? 2 : light.falloff === 'linear' ? 1 : 0
        planes.push(light.plane)
        radial[offset] = light.bands ?? 0
        radial[offset + 1] = planes.indexOf(light.plane) + 1
        radial[offset + 2] = Number(light.reach === 'scene')
        radial[offset + 3] = light.softness ?? 0
        soft ||= row >= 0 && !!light.softness && filter[0]! > 0 && caps.maximumPenumbra >= 1
        if (spot) setCone(cones, offset, light)
      }
      return { spot, soft, cones, filter }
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
  let rows: Selection['rows']
  return {
    prepare(frame: Selection) {
      rows = frame.rows
      effects = values.update(frame)
    },
    before() {
      map.draw(rows)
    },
    after(picture: GpuTexture, view: PictureView) {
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
      mask.destroy()
      map.destroy()
      output?.destroy()
      screen.destroy()
    },
  }
}
