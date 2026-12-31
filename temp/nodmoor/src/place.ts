// What a place is made of. Every place is a square of one-metre tiles that joins up with itself on all four sides, and
// the rules and the drawing both read it from here.

type Water = 'shallow' | 'deep'
/** `high` is the top of the ground in metres. `top` names its picture. */
export type Tile = {
  high: number
  top: string
  water?: Water
  /** Nothing is there, and nobody goes there. */ gone?: boolean
}
export type Prop = {
  kind: string
  x: number
  z: number
  high?: number
  /** Degrees round the upright axis. */
  turn?: number
  size?: number
  /** Nobody walks nearer to its middle than this. */
  solid?: number
  /** Picks one of the colours or shapes of its kind. */
  style?: string
  /** On a wall: which way is out of the room, 0 towards +z, 1 +x, 2 -z and 3 -x. It goes when we look in from there. */
  out?: 0 | 1 | 2 | 3
}
export type Keepsake = 'lamp' | 'sheet' | 'stilts' | 'thimble' | 'bell'
export type PlaceId = 'room' | 'landing' | 'marsh' | 'washing' | 'orchard' | 'under' | 'doll'
/** Something Oti can use where they stand. */
export type Spot = { x: number; z: number; high?: number } & (
  | { does: 'door'; to: PlaceId; at: { x: number; z: number; face: number }; small?: boolean }
  | { does: 'find'; keep: Keepsake }
  | { does: 'bed' | 'bowl' | 'out' }
)
/** A box nobody walks through: its middle and its width each way. */
export type Block = { x: number; z: number; wide: number; deep: number }
export type Lamp = {
  x: number
  y: number
  z: number
  colour: readonly [number, number, number]
  power: number
  reach: number
  /** It only lights: nothing is seen to glow. */ bare?: boolean
}
/** A picture that stands in the ground: a reed, a tuft, a stone. */
export type Plant = {
  picture: string
  frame: number
  x: number
  z: number
  high: number
  flip: boolean
  sways: boolean
}
export type Kind = 'lampling' | 'heron' | 'peg' | 'watcher' | 'hare' | 'moth' | 'other-oti'
export type Place = {
  id: PlaceId
  wide: number
  tiles: readonly Tile[]
  side: string
  props: readonly Prop[]
  plants: readonly Plant[]
  lamps: readonly Lamp[]
  /** Clouds go over it. */
  clouds?: boolean
  /** In a small place the camera stays near this spot instead of going all the way with Oti. */
  middle?: { x: number; z: number }
  /** Who lives here, and where each starts. */
  folk: readonly { kind: Kind; x: number; z: number }[]
  spots: readonly Spot[]
  blocks: readonly Block[]
  sun: { colour: readonly [number, number, number]; strength: number; from: readonly [number, number, number] }
  /** What drifts in the air, if anything. */
  air?: { colour: string; count: number }
  /** The colour of the mist, if there is any. */
  mist?: string
  /** How strong the small light is that Oti carries about. */
  own?: number
  /** False where the lamps cannot be seen, only their light. */
  glows?: boolean
}

/** How far down the water lies under ground of height 0. */
export const waterLine = -0.3

export const wrap = (value: number, wide: number) => ((value % wide) + wide) % wide
/** The short way round from one coordinate to another. */
export const toward = (from: number, to: number, wide: number) => wrap(to - from + wide / 2, wide) - wide / 2
export const apart = (a: { x: number; z: number }, b: { x: number; z: number }, wide: number) => {
  const [x, z] = [toward(a.x, b.x, wide), toward(a.z, b.z, wide)]
  return Math.sqrt(x * x + z * z)
}
export const tileAt = (place: Pick<Place, 'wide' | 'tiles'>, x: number, z: number) =>
  place.tiles[Math.floor(wrap(z, place.wide)) * place.wide + Math.floor(wrap(x, place.wide))]!

/** The same number from 0 to 1 for the same three, on every machine. */
export function chance(x: number, z: number, seed: number) {
  let mixed = Math.imul(x + 374761, 668265263) ^ Math.imul(z + 1274126, 1597334677) ^ Math.imul(seed + 7, 2246822519)
  mixed = Math.imul(mixed ^ (mixed >>> 15), 2246822519)
  mixed = Math.imul(mixed ^ (mixed >>> 13), 3266489917)
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296
}
const ease = (share: number) => share * share * (3 - 2 * share)
/** Smooth lumps `size` across that join up with themselves after `wide`. */
export function lumps(x: number, z: number, size: number, wide: number, seed: number) {
  const across = Math.round(wide / size)
  const [a, b] = [(wrap(x, wide) / wide) * across, (wrap(z, wide) / wide) * across]
  const [left, top] = [Math.floor(a), Math.floor(b)]
  const [right, down] = [ease(a - left), ease(b - top)]
  const at = (dx: number, dz: number) => chance((left + dx) % across, (top + dz) % across, seed)
  const [one, two] = [at(0, 0) + (at(1, 0) - at(0, 0)) * right, at(0, 1) + (at(1, 1) - at(0, 1)) * right]
  return one + (two - one) * down
}

type Point = { x: number; z: number }
/** How far a point is from a line between two others, the short way round. */
export function fromLine(point: Point, a: Point, b: Point, wide: number) {
  const [x, z] = [toward(a.x, point.x, wide), toward(a.z, point.z, wide)]
  const [dx, dz] = [b.x - a.x, b.z - a.z]
  const share = Math.min(1, Math.max(0, (x * dx + z * dz) / (dx * dx + dz * dz || 1)))
  return Math.sqrt((x - dx * share) ** 2 + (z - dz * share) ** 2)
}
export const makeTiles = (wide: number, tile: (x: number, z: number) => Tile): Tile[] =>
  Array.from({ length: wide * wide }, (_, index) => tile(index % wide, Math.floor(index / wide)))

/** Scatters plants over the tiles. `pick` says what grows on one, and how many. */
export function sow(
  place: Pick<Place, 'wide' | 'tiles'>,
  pick: (
    tile: Tile,
    x: number,
    z: number,
  ) => readonly { picture: string; count: number; frames: number; sways?: boolean; sunk?: number }[],
): Plant[] {
  const plants: Plant[] = []
  for (const [index, tile] of place.tiles.entries()) {
    const [x, z] = [index % place.wide, Math.floor(index / place.wide)]
    for (const [row, { picture, count, frames, sways = false, sunk = 0 }] of pick(tile, x, z).entries())
      for (let one = 0; one < count; one += 1)
        plants.push({
          picture,
          frame: Math.floor(chance(x * 9 + one, z, 100 + row) * frames),
          x: x + chance(x, z * 9 + one, 110 + row),
          z: z + chance(x * 5 + one, z * 3, 120 + row),
          high: tile.high - sunk,
          flip: chance(x + one, z, 130 + row) > 0.5,
          sways,
        })
  }
  return plants
}
