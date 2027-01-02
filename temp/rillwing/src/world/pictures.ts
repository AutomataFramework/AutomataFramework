// Paints every rock and ground picture when the game opens, from the same seeds each time. Nothing to download.
import type { TextureSource } from '@automataframework/3d'
import { clamp, seededRandom } from '@automataframework/core'
import { paintSky } from './sky.ts'

type Field = Float32Array
const ease = (t: number) => t * t * (3 - 2 * t)
const smooth = (from: number, to: number, value: number) => ease(clamp((value - from) / (to - from)))

/** Smooth noise from 0 to 1 that joins up with itself, `across` by `down` lumps to the picture. */
function lumps(size: number, across: number, down: number, seed: number): Field {
  const random = seededRandom(seed)
  const lattice = Float32Array.from({ length: across * down }, () => random())
  const field = new Float32Array(size * size)
  const columns = Array.from({ length: size }, (_, x) => {
    const place = (x / size) * across
    const left = Math.floor(place)
    return { left, right: (left + 1) % across, share: ease(place - left) }
  })
  for (let y = 0; y < size; y++) {
    const place = (y / size) * down
    const low = Math.floor(place)
    const share = ease(place - low)
    const from = low * across
    const to = ((low + 1) % down) * across
    for (let x = 0; x < size; x++) {
      const one = columns[x]!
      const bottom = lattice[from + one.left]! + (lattice[from + one.right]! - lattice[from + one.left]!) * one.share
      const top = lattice[to + one.left]! + (lattice[to + one.right]! - lattice[to + one.left]!) * one.share
      field[y * size + x] = bottom + (top - bottom) * share
    }
  }
  return field
}
/** Several sizes of lump together. */
function rough(size: number, across: number, down: number, seed: number, layers: number): Field {
  const field = new Float32Array(size * size)
  let weight = 0.5
  let whole = 0
  for (let layer = 0; layer < layers; layer++) {
    const one = lumps(size, across << layer, down << layer, seed + layer)
    for (let index = 0; index < field.length; index++) field[index]! += one[index]! * weight
    whole += weight
    weight *= 0.52
  }
  for (let index = 0; index < field.length; index++) field[index]! /= whole
  return field
}

type Colour = readonly [number, number, number]
const colour = (hex: string): Colour => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as never
const mixed = (from: Colour, to: Colour, share: number): Colour => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
]
const picture = (size: number): TextureSource => ({
  width: size,
  height: size,
  bytes: new Uint8Array(size * size * 4),
})
function put({ bytes }: TextureSource, index: number, [red, green, blue]: Colour, alpha = 255) {
  const at = index * 4
  bytes[at] = Math.min(red, 255)
  bytes[at + 1] = Math.min(green, 255)
  bytes[at + 2] = Math.min(blue, 255)
  bytes[at + 3] = alpha
}
/** Turns heights into the directions a surface faces. */
function relief(size: number, height: Field, strength: number, joins: boolean): TextureSource {
  const made = picture(size)
  for (let y = 0; y < size; y++) {
    const up = joins ? (y + 1) % size : Math.min(y + 1, size - 1)
    const down = joins ? (y + size - 1) % size : Math.max(y - 1, 0)
    for (let x = 0; x < size; x++) {
      const across = (height[y * size + ((x + size - 1) % size)]! - height[y * size + ((x + 1) % size)]!) * strength
      const along = (height[down * size + x]! - height[up * size + x]!) * strength
      const far = Math.sqrt(across * across + along * along + 1)
      put(made, y * size + x, [128 + (across / far) * 127, 128 + (along / far) * 127, 128 + 127 / far])
    }
  }
  return made
}

/** Beds from the river up: dark iron-red sandstone, then orange, then salmon, then a pale cap. */
const layers = [
  { until: 0.27, paints: ['#96432a', '#a84f2e', '#84392a', '#b25a35'] },
  { until: 0.52, paints: ['#c0663a', '#ad5330', '#cc7845', '#b85d36'] },
  { until: 0.76, paints: ['#c97a4e', '#bb6840', '#d38b5e', '#a9583a'] },
  { until: 2, paints: ['#dba878', '#e5bd90', '#cf9365', '#e0b083'] },
]
/** The canyon wall from the water up to the grass on the rim, layer upon layer. */
function strata(size: number) {
  const random = seededRandom(77)
  const beds: { from: number; paint: Colour; hard: number }[] = []
  for (let from = 0, index = 0; from < 1.1; index++) {
    beds.push({
      from,
      paint: colour(layers.find(({ until }) => from < until)!.paints[Math.floor(random() * 4)]!),
      hard: random(),
    })
    from += 0.006 + random() ** 2.4 * 0.085
  }
  const bend = rough(size, 5, 2, 11, 3)
  const grain = rough(size, 72, 56, 21, 4)
  const thin = rough(size, 9, 190, 31, 3)
  const streak = rough(size, 130, 3, 41, 3)
  const patch = rough(size, 11, 5, 51, 4)
  const crack = rough(size, 47, 7, 61, 4)
  const colours = picture(size)
  const roughness = picture(size)
  const height = new Float32Array(size * size)
  const varnish = colour('#4b2a26')
  const pale = colour('#edc79c')
  const sand = colour('#cf9a68')
  const grass = colour('#8b8a4c')
  let bed = 0
  for (let y = 0; y < size; y++) {
    const v = y / size
    const top = smooth(0.925, 0.945, v)
    for (let x = 0; x < size; x++) {
      const index = y * size + x
      const place = v + (bend[index]! - 0.5) * 0.05
      while (bed > 0 && beds[bed]!.from > place) bed--
      while (bed + 1 < beds.length && beds[bed + 1]!.from <= place) bed++
      const here = beds[bed]!
      const next = beds[bed + 1] ?? here
      const edge = smooth(next.from - 0.0035, next.from, place)
      const hard = here.hard + (next.hard - here.hard) * edge
      const split = smooth(0.06, 0, Math.abs(crack[index]! - 0.5)) * hard
      const fine = grain[index]!
      let paint = mixed(here.paint, next.paint, edge)
      paint = mixed(paint, pale, smooth(0.56, 0.8, thin[index]!) * 0.26)
      paint = mixed(paint, colours4.deep, smooth(0.46, 0.2, thin[index]!) * 0.5)
      const stain = smooth(0.52, 0.72, streak[index]!) * smooth(0.36, 0.62, patch[index]!) * (0.35 + hard * 0.45)
      paint = mixed(paint, varnish, stain * 0.8)
      paint = mixed(paint, pale, smooth(0.6, 0.78, 1 - streak[index]!) * smooth(0.5, 0.7, patch[index]!) * 0.35)
      const shade = 0.72 + fine * 0.52 - split * 0.4
      paint = [paint[0] * shade, paint[1] * shade, paint[2] * shade]
      const field = mixed(sand, grass, smooth(0.45, 0.62, patch[index]!) * 0.7)
      const light = 0.7 + fine * 0.6
      put(colours, index, mixed(paint, [field[0] * light, field[1] * light, field[2] * light], top))
      height[index] = hard * 1.5 + thin[index]! * 1.5 + fine * 2.6 - split * 1.6 + streak[index]! * 0.5
      const matt = 225 - stain * 105 + fine * 20
      put(roughness, index, [matt, matt, matt])
    }
  }
  return {
    colour: colours,
    normal: relief(size, height, size / 640, true),
    roughness,
  }
}
const colours4 = { deep: colour('#7a2f20') }

/** The river's bed and banks, from the deepest water out to the scree. */
function bank(size: number) {
  const grain = rough(size, 32, 32, 71, 5)
  const patch = rough(size, 5, 6, 81, 5)
  const stones = rough(size, 88, 88, 91, 2)
  const colours = picture(size)
  const roughness = picture(size)
  const height = new Float32Array(size * size)
  const [bed, wet, sand, grass, dry, scree] = ['#5f7f6c', '#8d6a4a', '#d9ae7c', '#6f8a3c', '#a59a55', '#b2643d'].map(
    colour,
  ) as [Colour, Colour, Colour, Colour, Colour, Colour]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = y * size + x
      const v = y / size + (patch[index]! - 0.5) * 0.16
      let paint = mixed(bed, wet, smooth(0.1, 0.2, v))
      paint = mixed(paint, sand, smooth(0.2, 0.27, v))
      const green = mixed(grass, dry, smooth(0.35, 0.7, grain[index]!))
      paint = mixed(paint, green, smooth(0.33, 0.42, v) * smooth(0.36, 0.5, patch[index]!))
      paint = mixed(paint, scree, smooth(0.62, 0.84, v))
      const pebble = smooth(0.55, 0.75, stones[index]!)
      const light = 0.62 + grain[index]! * 0.62 + pebble * 0.12
      put(colours, index, [paint[0] * light, paint[1] * light, paint[2] * light])
      height[index] = grain[index]! * 3 + pebble * 1.4
      const matt = 235 - smooth(0.3, 0.18, v) * 130
      put(roughness, index, [matt, matt, matt])
    }
  return {
    colour: colours,
    normal: relief(size, height, size / 420, false),
    roughness,
  }
}

/** Dry country: sand with scrub in it. */
function country(size: number) {
  const grain = rough(size, 24, 24, 101, 5)
  const patch = rough(size, 4, 4, 111, 4)
  const bush = rough(size, 46, 46, 121, 2)
  const colours = picture(size)
  const height = new Float32Array(size * size)
  const [sand, red, scrub] = ['#cf9a68', '#b8683f', '#6d7443'].map(colour) as [Colour, Colour, Colour]
  for (let index = 0; index < size * size; index++) {
    let paint = mixed(sand, red, smooth(0.35, 0.7, patch[index]!))
    const grown = smooth(0.62, 0.7, bush[index]!) * smooth(0.3, 0.55, patch[index]!)
    paint = mixed(paint, scrub, grown)
    const light = 0.7 + grain[index]! * 0.55 - grown * 0.12
    put(colours, index, [paint[0] * light, paint[1] * light, paint[2] * light])
    height[index] = grain[index]! * 2 + grown * 3
  }
  return { colour: colours, normal: relief(size, height, size / 420, true) }
}

/** A spray of leaves on nothing. */
function leaves(size: number) {
  const random = seededRandom(9)
  const made = picture(size)
  for (let index = 0; index < size * size; index++) put(made, index, [92, 122, 44], 0)
  for (let leaf = 0; leaf < 150; leaf++) {
    const angle = random() * Math.PI * 2
    const far = Math.sqrt(random()) * 0.4
    const [x, y] = [0.5 + Math.cos(angle) * far, 0.5 + Math.sin(angle) * far]
    const turn = random() * Math.PI * 2
    const long = 0.055 + random() * 0.035
    const light = 0.62 + random() * 0.6
    const tint = mixed(colour('#6f9440'), colour('#b9b84c'), random() ** 2)
    const reach = Math.ceil(long * size)
    for (let down = -reach; down <= reach; down++)
      for (let across = -reach; across <= reach; across++) {
        const [px, py] = [Math.round(x * size) + across, Math.round(y * size) + down]
        if (px < 0 || py < 0 || px >= size || py >= size) continue
        const along = (across * Math.cos(turn) + down * Math.sin(turn)) / size / long
        const wide = (down * Math.cos(turn) - across * Math.sin(turn)) / size / long
        if (Math.abs(along) > 1 || Math.abs(wide) > 0.42 * (1 - along * along)) continue
        const vein = Math.abs(wide) < 0.05 ? 1.12 : 1
        put(made, py * size + px, [tint[0] * light * vein, tint[1] * light * vein, tint[2] * light * vein])
      }
  }
  return made
}

/** Woven straw: strands that cross at two slants. */
function straw(size: number) {
  const random = seededRandom(19)
  const colours = picture(size)
  const height = new Float32Array(size * size)
  for (let index = 0; index < size * size; index++) put(colours, index, [84, 58, 34])
  for (let strand = 0; strand < 900; strand++) {
    const slant = (random() < 0.5 ? 0.28 : -0.34) + (random() - 0.5) * 0.5
    const [x, y] = [random() * size, random() * size]
    const long = size * (0.16 + random() * 0.2)
    const paint = mixed(colour('#a97f49'), colour('#e8cd94'), random())
    for (let step = 0; step < long; step++)
      for (const across of [-1, 0, 1]) {
        const column = Math.floor(x + step) % size
        const row = (((Math.floor(y + step * slant) + across) % size) + size) % size
        const light = across ? 0.78 : 1.06
        put(colours, row * size + column, [paint[0] * light, paint[1] * light, paint[2] * light])
        height[row * size + column] = across ? 0.6 : 1.3
      }
  }
  return { colour: colours, normal: relief(size, height, 1, true) }
}

export function paintPictures(size: 1024 | 2048): Record<string, TextureSource> {
  const wall = strata(size)
  const ground = bank(1024)
  const above = country(1024)
  const nest = straw(256)
  return {
    'strata-colour': wall.colour,
    'strata-normal': wall.normal,
    'strata-roughness': wall.roughness,
    'bank-colour': ground.colour,
    'bank-normal': ground.normal,
    'bank-roughness': ground.roughness,
    'country-colour': above.colour,
    'country-normal': above.normal,
    'leaf-colour': leaves(256),
    'sky-colour': paintSky(),
    'straw-colour': nest.colour,
    'straw-normal': nest.normal,
  }
}
