import { clamp, length2D, type Vector2D } from '@automataframework/core'
import type { GroundShadow2D, Source } from './sources.ts'
import { stripOf } from './strip.ts'
import type { Lighting } from './uniforms.ts'

type Lamp = Extract<Source, { radius: number }>
type Feet = Vector2D & { width: number; height: number; plane: number; pixelArt: boolean }
const radians = Math.PI / 180

function fadeAt(light: Lamp, x: number, y: number) {
  const distance = length2D({ x, y })
  if (distance >= light.radius) return 0
  if (distance < 0.5) return 1
  const ratio = distance / light.radius
  const fade = light.falloff === 'none' ? 1 : light.falloff === 'linear' ? 1 - ratio : (1 - ratio * ratio) ** 2
  const value = light.bands ? Math.ceil(fade * light.bands) / light.bands : fade
  if (light.type === 'point') return value
  const angle = light.direction * radians
  const cosine = (x * Math.cos(angle) + y * Math.sin(angle)) / distance
  const inner = Math.cos((light.innerAngle * radians) / 2),
    outer = Math.cos((light.outerAngle * radians) / 2)
  if (inner === outer) return cosine >= outer ? value : 0
  const t = clamp((cosine - outer) / (inner - outer))
  return value * t * t * (3 - 2 * t)
}

function corners(feet: Feet, shadow: GroundShadow2D, ux: number, uy: number, length: number) {
  const [across, down] = shadow.anchor ?? [0.5, 1]
  const snap = (value: number) => (feet.pixelArt ? Math.round(value) : value)
  const card = shadow.facing === 'card'
  const point = (column: number, row: number) => {
    const x = (column - across) * feet.width,
      h = (down - row) * length
    return [
      snap(feet.x + (card ? x : -x * uy) + h * ux),
      snap(feet.y + ((card ? 0 : x * ux) + h * uy) * (shadow.flatten ?? 0.5)),
    ]
  }
  return [...point(0, 0), ...point(1, 0), ...point(0, 1), ...point(1, 1)]
}

export function groundFrame({ drawn, rows }: Lighting, width: number) {
  const strips = rows.map(({ light, pieces }) => stripOf(pieces, light.radius, width))
  function sampleFeet(light: Lamp, feet: Feet, across: number) {
    const x = feet.x - light.x,
      y = feet.y - light.y
    const fade = fadeAt(light, x, y)
    const row = feet.plane === light.plane ? rows.findIndex((item) => item.light === light) : -1
    const strip = strips[row]
    let stand = 0
    if (fade)
      for (let index = 0; index < 16; index++) {
        const offset = x + feet.width * (index / 15 - across)
        if (fadeAt(light, offset, y) && !strip?.(offset, y).shadow) stand += 1 / 16
      }
    return { light, row, x, y, fade, stand, weight: (light.intensity ?? 1) * fade * stand }
  }
  return (feet: Feet, shadow: GroundShadow2D = {}) => {
    const { opacity = 0.35, contact = 0.5, flatten = 0.5, maximumLength = 2 * feet.height } = shadow
    const across = shadow.anchor?.[0] ?? 0.5
    const sources = drawn.filter((light) => (light.intensity ?? 1) > 0 && (!shadow.light || shadow.light === light.id))
    const sun = sources.find((light) => light.type === 'sun')
    const candidates = sun
      ? []
      : sources.flatMap((light) =>
          'radius' in light && (light.plane === feet.plane || light.reach === 'scene')
            ? [sampleFeet(light, feet, across)]
            : [],
        )
    const ranked = candidates.toSorted(
      (a, b) => b.weight - a.weight || (a.light.id < b.light.id ? -1 : a.light.id > b.light.id ? 1 : 0),
    )
    const span = contact * feet.width
    const strength = opacity * (sun ? 1 : Math.max(0, ...ranked.map((item) => item.fade * item.stand)))
    const blob =
      span && strength
        ? {
            base: strength,
            light: undefined,
            fade: 1,
            row: -1,
            corners: corners({ ...feet, width: span }, { anchor: [0.5, 0.5], flatten, facing: 'card' }, 0, 1, span),
          }
        : undefined
    const silhouettes: { corners: number[]; base: number; fade: number; light: Source; row: number }[] = []
    if (sun) {
      const angle = sun.direction * radians
      const length = Math.min(maximumLength, feet.height / Math.tan(sun.elevation * radians))
      if (length >= 1)
        silhouettes.push({
          corners: corners(feet, shadow, Math.cos(angle), Math.sin(angle), length),
          base: opacity,
          fade: 1,
          light: sun,
          row: -1,
        })
    }
    const total = (ranked[0]?.weight ?? 0) + (ranked[1]?.weight ?? 0)
    if (total)
      for (const { light, x, y, row, weight, stand, fade } of ranked.slice(0, 2)) {
        const distance = length2D({ x, y })
        const away = clamp((distance - 4) / 28)
        const k = Math.max(0, weight - (ranked[2]?.weight ?? 0))
        const base = (opacity * away * stand * k) / total
        const length = Math.min(maximumLength, (feet.height * distance) / (light.height ?? 32))
        if (base && length >= 1)
          silhouettes.push({
            corners: corners(feet, shadow, x / distance, y / distance, length),
            base,
            fade,
            light,
            row,
          })
      }
    return { ranked, silhouettes, blob }
  }
}
