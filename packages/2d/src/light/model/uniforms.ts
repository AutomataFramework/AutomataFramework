import type { GpuTexture } from '@automataframework/core/render'
import { capacity, type clip } from './projection.ts'
import type { Source } from './sources.ts'

type Piece = NonNullable<ReturnType<typeof clip>>
export type Lighting = {
  drawn: Source[]
  rows: { light: Extract<Source, { radius: number }>; pieces: Piece[] }[]
  lowered: { setting: string; reason: string }[]
}
export type Limits = {
  softSamples: number
  maximumPenumbra: number
  maximumLights: number
  maximumShadowLights: number
  maximumSegments: number
  shadowMapWidth: number
}
export function setCone(cones: Float32Array, offset: number, light: Lighting['rows'][number]['light']) {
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

export function uniforms(caps: Limits, strip: GpuTexture) {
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
    update({ drawn, rows, lowered }: Lighting) {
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
