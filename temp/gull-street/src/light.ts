// The evening light: a low sun over the water, warm lamps, and neon in the shade.
import type { Vector3D } from '@automataframework/core'
import type { ModernLookOptions } from '@automataframework/3d/modern'
import type { BuiltScene, LinearColour } from '@automataframework/3d'
import type { Town } from './town.ts'

type Lamp = NonNullable<ModernLookOptions['points']>[number]
function lamp(
  id: string,
  position3D: Vector3D,
  lumens: number,
  range: number,
  colour: LinearColour,
  place: Lamp['lamp'] = 'exterior',
): Lamp {
  return {
    id,
    position3D,
    lamp: place,
    range,
    colour,
    power: { retro: lumens / 1000, physical: lumens },
    axis3D: { x: 0, y: 0, z: 0 },
    cone: { inner: 0, outer: 0 },
    shadow: false,
    reserved: [0, 0],
  }
}
/**
 * Light from neighbours, read by how much sunlit wall and paving each corner sees. Without it, an unbaked Modern
 * scene gets the same strong grey fill everywhere and shade disappears.
 */
function bounce() {
  const width = 64
  const bytes = new Uint8Array(width * 4)
  for (let index = 0; index < width; index += 1) {
    const share = index / (width - 1)
    bytes.set([14 + share * 220, 17 + share * 128, 26 + share * 72, 40], index * 4)
  }
  return { width, height: 1, bytes }
}
const warm: LinearColour = [1, 0.62, 0.3]
export function sunset(town: Town): ModernLookOptions & { scene: BuiltScene } {
  const points = town.lamps.map(([x, y, z], index) => lamp('lamp-' + index, { x, y, z }, 900, 9, warm))
  const neon = (id: string, x: number, y: number, z: number, colour: LinearColour, lumens = 900, range = 8) =>
    points.push(lamp(id, { x, y, z }, lumens, range, colour))
  neon('diner', -12.7, 5, 11.6, [1, 0.2, 0.45])
  neon('marlin', 3.1, 9, 12.2, [0.2, 1, 0.85], 700)
  neon('lido', -11.5, 7.5, -21.6, [1, 0.2, 0.45], 1500, 11)
  neon('marquee', -11.5, 3.4, -22, [1, 0.6, 0.25], 1600, 8)
  neon('noodles', 2.5, 4.8, -22.6, [1, 0.5, 0.15], 900)
  neon('suds', -9.5, 4.8, -11.4, [0.2, 1, 0.85], 900)
  neon('pawn', 9.5, 4.8, -11.4, [1, 0.5, 0.15], 900)
  neon('bar', -29.6, 4.8, -23.5, [1, 0.15, 0.1], 900)
  // The alley is the way through, so it is lit as one.
  for (const [index, z] of [7, 2, -3, -8].entries())
    points.push(lamp('alley-' + index, { x: index % 2 ? -1.2 : 1.2, y: 3.4, z }, 2400, 9, [1, 0.66, 0.36]))
  neon('garage', 34, 2.9, -8.5, [1, 0.72, 0.42], 2600, 9)
  for (const [index, [x, z]] of (
    [
      [-12.7, 8],
      [-5.2, 8],
      [7, 8],
      [14.5, 8],
      [-9.5, -8],
      [9.5, -8],
      [-33, 4],
      [-33, -7.5],
      [-33, -23],
      [-25, -26],
      [-11.5, -26],
      [2.5, -26],
      [15, -26],
      [26, -26],
      [33, -24],
      [33, 3.5],
    ] as const
  ).entries())
    points.push(lamp('shop-' + index, { x, y: 2.8, z }, 1100, 6.5, [1, 0.7, 0.42], 'interior'))
  return {
    scene: town.scene,
    points,
    lightmap: bounce(),
    water: { bounds: [-420, 34, 420, 690], height: -2.55, flow: [0.05, -0.12], depth: 1.4 },
  }
}
