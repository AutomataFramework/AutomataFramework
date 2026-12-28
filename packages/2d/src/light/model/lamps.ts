import { length2D, type CardFrame2D, type Rectangle } from '@automataframework/core'
import type { Lighting } from './uniforms.ts'

type Radial = NonNullable<CardFrame2D['radial']>

export function stageLamps(
  { drawn, rows }: Lighting,
  area: Rectangle,
  width: number,
  units: number,
  layers: ReadonlyMap<string, { order: number; depth: number }>,
) {
  const pixelsPerUnit = (width / area.width) * units
  const depth = new Map(Array.from(layers.values(), (layer) => [layer.order, layer.depth]))
  const lamps: Radial['lamps'] = []
  for (const light of drawn) {
    if (!('radius' in light)) continue
    const { id, plane, colour, radius, height = 32, softness = 0 } = light
    const angle = light.type === 'spot' ? (light.direction * Math.PI) / 180 : 0
    lamps.push({
      id,
      plane,
      colour,
      radius,
      softness,
      intensity: (light.intensity ?? 1) * (light.gain ?? 1),
      position3D: {
        x: area.left / units + light.x / pixelsPerUnit,
        y: -area.top / units - light.y / pixelsPerUnit,
        z: (depth.get(plane) ?? 0) + height / pixelsPerUnit,
      },
      range: length2D({ x: radius, y: height }) / pixelsPerUnit,
      row: radius > 1 ? rows.findIndex((row) => row.light === light) : -1,
      scene: light.reach === 'scene',
      ...(light.type === 'spot' && {
        direction3D: { x: Math.cos(angle), y: -Math.sin(angle), z: 0 },
        cone: {
          inner: Math.cos((light.innerAngle * Math.PI) / 360),
          outer: Math.cos((light.outerAngle * Math.PI) / 360),
        },
      }),
    })
  }
  return { pixelsPerUnit, lamps }
}
