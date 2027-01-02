// Everything solid, as meshes in pieces of ten metres. Only the pieces round Oti are drawn.
import type { BuiltMesh, BuiltScene, Material } from '@automataframework/3d'
import { type Place, type Prop, wrap } from '../place.ts'
import { built } from './mesh.ts'
import { eased, seen, thins } from '../draw/view.ts'
import { spread } from '../rules/dream.ts'
import { type Pile, groundOf, pileUp } from './ground.ts'
import { partsOf, reflected } from './props.ts'

const piece = 10
const beyond = 30

const plain = (id: string, colour: string, more: Partial<Material> = {}): Material => ({
  id,
  colour,
  roughness: 1,
  metallic: 0,
  emissive: '#000000',
  normalStrength: 1,
  opacity: 1,
  repeat: [1, 1],
  maps: {},
  ...more,
})
const materials = {
  flame: plain('flame', '#ffd98a', { emissive: '#ffd98a', emissiveStrength: 1 }),
  brass: plain('brass', '#dca544'),
  moonlight: plain('moonlight', '#8fb4ff', { emissive: '#8fb4ff', emissiveStrength: 0.8 }),
  dawn: plain('dawn', '#ff8aa8', { emissive: '#ff8aa8', emissiveStrength: 0.8 }),
  thread: plain('thread', '#d23b3f', { emissive: '#7a1420', emissiveStrength: 0.35 }),
}

/** How far its lamp hangs from the foot of a street lamp. */
const arm = ({ turn = 0, size = 1 }: Prop) =>
  [Math.cos((turn * Math.PI) / 180) * 1.12 * size, -Math.sin((turn * Math.PI) / 180) * 1.12 * size] as const
const compass = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const
type Spot = {
  kind?: Prop['kind']
  place: number
  x: number
  z: number
  tall?: boolean
  /** How far to the side its lamp hangs. */ lean?: readonly [number, number]
  /** Which way the back of a wall looks. */ out?: readonly [number, number]
}
/** Things that can hide somebody who walks behind them. */
const tall = new Set([
  'lamp',
  'door',
  'tree',
  'leg',
  'shoe',
  'basket',
  'reel',
  'house',
  'wall',
  'candle',
  'desk',
  'shelf',
  'bowl',
])
/** Half the width of each, how far it reaches up the screen, and how much stays when it is in the way. */
const cover: Partial<Record<Prop['kind'], readonly [number, number, number]>> = {
  candle: [0.4, 2.4, 0],
  lamp: [0.4, 4.6, 0.25],
  tree: [2.3, 5, 0.08],
  shoe: [1.7, 4.4, 0.04],
  bowl: [0.9, 1.9, 0.15],
}
/** Drawn as pictures by the scene, not as meshes. */
const pictured = new Set(['sheet'])

export type Eye = {
  place: number
  x: number
  z: number
  oti: { x: number; z: number }
  /** Where the camera hangs. */ lens: { x: number; z: number }
}
export function buildWorld(places: readonly Place[]): { scene: BuiltScene; opacity(owner: number): number; eye: Eye } {
  const meshes: BuiltMesh[] = []
  const where = new Map<number, Spot>()
  const eye: Eye = { place: 0, x: 0, z: 0, oti: { x: 0, z: 0 }, lens: { x: 0, z: 0 } }
  let owner = 5000
  for (const [index, place] of places.entries()) {
    for (let z = -beyond; z < place.wide + beyond; z += piece)
      for (let x = -beyond; x < place.wide + beyond; x += piece) {
        const pile: Pile = groundOf(place, x, z, piece)
        for (const prop of place.props) {
          if (pictured.has(prop.kind)) continue
          const [dx, dz] = [wrap(prop.x - x, place.wide), wrap(prop.z - z, place.wide)]
          if (dx >= piece || dz >= piece) continue
          // A tall thing has a pile of its own, so that it can thin out in front of Oti.
          const own: Pile = tall.has(prop.kind) || prop.out !== undefined ? new Map() : pile
          for (const [name, shape] of Object.entries(partsOf({ ...prop, x: x + dx, z: z + dz }))) {
            pileUp(own, name, shape)
            if (place.id === 'marsh') pileUp(pile, name, reflected(shape), 0.4)
          }
          if (own !== pile)
            keep(own, {
              place: index,
              x: x + dx,
              z: z + dz,
              tall: true,
              kind: prop.kind,
              ...(prop.kind === 'lamp' && { lean: arm(prop) }),
              ...(prop.out !== undefined && { out: compass[prop.out]! }),
            })
        }
        keep(pile, { place: index, x: x + piece / 2, z: z + piece / 2 })
      }
  }
  function keep(pile: Pile, spot: Spot) {
    for (const [name, shape] of pile) {
      owner += 1
      const mesh = built(name, owner, shape)
      for (let at = 0; at < mesh.positions.length; at += 3) mesh.positions[at]! += spot.place * spread
      for (const [at, { sky }] of shape.entries()) mesh.sky[at] = Math.round(sky * 255)
      delete mesh.probePivot3D
      meshes.push(mesh)
      where.set(owner, spot)
    }
  }
  return {
    scene: { meshes, surfaces: { materials, pictures: {} } },
    eye,
    opacity(id) {
      const spot = where.get(id)
      if (!spot) return 1
      if (spot.place !== eye.place) return 0
      const { side: across, front } = seen(spot.x - eye.x, spot.z - eye.z)
      if (Math.abs(across) > 26 || front > 14 || front < -31) return 0
      if (!spot.tall) return 1
      // A wall with the camera behind it is not there.
      if (spot.out)
        return (
          1 -
          Math.min(
            1,
            Math.max(0, ((eye.lens.x - spot.x) * spot.out[0] + (eye.lens.z - spot.z) * spot.out[1] + 0.8) / 0.8),
          )
        )
      const { side: beside, front: ahead } = seen(spot.x - eye.oti.x, spot.z - eye.oti.z)
      const stem = thins(beside, ahead, ...(cover[spot.kind!] ?? ([1, 3.6, 0.08] as const)))
      const hung = spot.lean && seen(...spot.lean)
      const under =
        !hung || ahead + hung.front < 2.4 ? 1 : thins(beside + hung.side, ahead + hung.front, 0.6, 5.2, 0.12)
      return eased(spot, Math.min(stem, under))
    },
  }
}
export { spread }
