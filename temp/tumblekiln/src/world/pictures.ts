// Paints every surface when the game opens, from the same seeds each time. Nothing to download.
import type { TextureSource } from '@automataframework/3d'
import { clamp, seededRandom } from '@automataframework/core'
import { type Colour, colour, lumps, mixed, picture, put, relief, rough, smooth } from './paint.ts'
import { paintSky } from './sky.ts'

const lit = ([red, green, blue]: Colour, light: number): Colour => [red * light, green * light, blue * light]
const grey = (value: number): Colour => [value, value, value]
/** A picture, its relief and its shine, all from one function of the place. */
function surface(
  size: number,
  strength: number,
  paint: (index: number, u: number, v: number) => { colour: Colour; height: number; matt: number },
  joins = true,
) {
  const [colours, roughness, height] = [picture(size), picture(size), new Float32Array(size * size)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = y * size + x
      const made = paint(index, x / size, y / size)
      put(colours, index, made.colour)
      put(roughness, index, grey(made.matt * 255))
      height[index] = made.height
    }
  return { colour: colours, normal: relief(size, height, strength, joins), roughness }
}

/** The cut cliff, from its foot at 0 to the soil under the frieze at 1: beds of clay with old sherds pressed in rows. */
function clay(size: number) {
  const random = seededRandom(77)
  const paints = ['#b4533a', '#c4654a', '#a8483a', '#d07c58', '#bd5c44', '#dc9a72', '#9c4236', '#c97050'].map(colour)
  const beds: { from: number; paint: Colour; hard: number; sherds: boolean }[] = []
  for (let from = 0; from < 1.1; from += 0.02 + random() ** 1.6 * 0.07)
    beds.push({ from, paint: paints[Math.floor(random() * 8)]!, hard: random(), sherds: random() < 0.34 })
  const bend = rough(size, 4, 3, 11, 3)
  const grain = rough(size, 64, 64, 21, 4)
  const thin = rough(size, 6, 120, 31, 3)
  const patch = rough(size, 9, 7, 51, 4)
  const crack = rough(size, 26, 14, 61, 4)
  const [pale, dark, soil, cream, cobalt] = ['#f0b48a', '#6f2c2c', '#6b3a2c', '#f3ead6', '#2f5fc0'].map(colour) as [
    Colour,
    Colour,
    Colour,
    Colour,
    Colour,
  ]
  let bed = 0
  return surface(
    size,
    size / 700,
    (index, u, v) => {
      const place = v + (bend[index]! - 0.5) * 0.045
      while (bed > 0 && beds[bed]!.from > place) bed--
      while (bed + 1 < beds.length && beds[bed + 1]!.from <= place) bed++
      const here = beds[bed]!
      const next = beds[bed + 1] ?? here
      const seam = smooth(0.0035, 0, Math.abs(place - next.from))
      const split = smooth(0.045, 0, Math.abs(crack[index]! - 0.5)) * here.hard
      let paint = mixed(here.paint, pale, smooth(0.55, 0.8, thin[index]!) * 0.45)
      paint = mixed(paint, dark, smooth(0.45, 0.2, thin[index]!) * 0.35 + seam * 0.5 + split * 0.4)
      paint = mixed(paint, soil, smooth(0.955, 0.985, v + (patch[index]! - 0.5) * 0.02))
      // Broken pots: short slanted slips of blue and white along a few of the beds.
      const middle = (here.from + next.from) / 2
      const cell = u * 46
      const which = Math.floor(cell)
      const toss = Math.abs(Math.sin(which * 12.9 + here.from * 431) * 43758.5) % 1
      const off = (cell - which - 0.5) * 0.02 * (toss > 0.5 ? 1 : -1)
      const slip = here.sherds && toss > 0.42 && Math.abs(cell - which - 0.5) < 0.18 + toss * 0.2
      const sherd = slip ? smooth(0.0042, 0.0028, Math.abs(place - middle - off * 0.6)) : 0
      paint = mixed(paint, toss > 0.72 ? cobalt : cream, sherd)
      return {
        colour: lit(paint, 0.74 + grain[index]! * 0.5),
        height: here.hard * 1.4 + thin[index]! * 1.6 + grain[index]! * 2.4 - seam * 2 - split * 1.8 + sherd * 2.5,
        matt: 0.94 - sherd * 0.7,
      }
    },
    false,
  )
}

/** Glazed tiles, four to a picture: a blue flower in a ring, then a star, on milk white. */
function frieze(size: number) {
  const tone = rough(size, 5, 5, 7, 3)
  const pool = lumps(size, 40, 40, 17)
  const [milk, cobalt, sky, aqua, grout] = ['#f7f3e8', '#1f49b0', '#5f92dc', '#38b9b4', '#8c7f74'].map(colour) as [
    Colour,
    Colour,
    Colour,
    Colour,
    Colour,
  ]
  return surface(size, size / 300, (index, u, v) => {
    const [across, high] = [u * 2, v * 2]
    const [column, row] = [Math.floor(across), Math.floor(high)]
    const [x, y] = [across - column - 0.5, high - row - 0.5]
    const far = Math.hypot(x, y)
    const angle = Math.atan2(y, x)
    const edge = Math.max(Math.abs(x), Math.abs(y))
    const star = (column + row) % 2 === 1
    const petal = star
      ? 0.2 + 0.13 * Math.abs(Math.cos(angle * 4)) ** 3
      : 0.24 * Math.abs(Math.cos(angle * 2)) ** 0.55 + 0.03
    let paint = milk
    const ink = (share: number, one: Colour) => {
      paint = mixed(paint, one, share)
    }
    const line = 0.006
    ink(smooth(line, -line, far - petal), star ? cobalt : sky)
    ink(smooth(line, -line, far - petal * 0.62), star ? milk : cobalt)
    ink(smooth(line, -line, far - 0.075), star ? cobalt : milk)
    ink(smooth(line, -line, Math.abs(far - 0.375) - 0.016), cobalt)
    ink(smooth(line, -line, Math.hypot(Math.abs(x) - 0.5, Math.abs(y) - 0.5) - 0.17), aqua)
    ink(smooth(line, -line, Math.abs(Math.hypot(Math.abs(x) - 0.5, Math.abs(y) - 0.5) - 0.2) - 0.012), cobalt)
    const joint = smooth(0.484, 0.493, edge)
    ink(joint, grout)
    const dome = smooth(0.5, 0.44, edge)
    return {
      colour: lit(paint, 0.86 + tone[index]! * 0.2),
      height: dome * 5 + pool[index]! * 0.35,
      matt: 0.14 + joint * 0.7 + pool[index]! * 0.08,
    }
  })
}
/** Small sea-green tiles, for the inside of a loop and the top of a ribbon. */
function seaTiles(size: number) {
  const random = seededRandom(33)
  const tones = Array.from({ length: 256 }, () => random())
  const [deep, light, foam] = ['#1b8f9c', '#4fcfc6', '#d8f4ea'].map(colour) as [Colour, Colour, Colour]
  return surface(size, size / 260, (_, u, v) => {
    const [across, high] = [u * 8, v * 8]
    const [column, row] = [Math.floor(across), Math.floor(high)]
    const edge = Math.max(Math.abs(across - column - 0.5), Math.abs(high - row - 0.5))
    const tone = tones[row * 16 + column]!
    const band = row === 0 || row === 7
    const joint = smooth(0.44, 0.47, edge)
    const paint = band ? foam : mixed(deep, light, tone)
    return {
      colour: mixed(paint, colour('#6d8b86'), joint),
      height: smooth(0.5, 0.36, edge) * 3,
      matt: 0.16 + joint * 0.6,
    }
  })
}
/** Pale worn flags, laid in courses. */
function flags(size: number) {
  const grain = rough(size, 40, 40, 3, 4)
  const random = seededRandom(8)
  const tones = Array.from({ length: 64 }, () => random())
  const [cream, sand, moss] = ['#efdfc0', '#d8b98f', '#8a9a55'].map(colour) as [Colour, Colour, Colour]
  return surface(size, size / 380, (index, u, v) => {
    const row = Math.floor(v * 4)
    const across = u * 4 + (row % 2) * 0.5
    const column = Math.floor(across) % 4
    const edge = Math.max(Math.abs((across % 1) - 0.5), Math.abs(v * 4 - row - 0.5))
    const joint = smooth(0.45, 0.485, edge + (grain[index]! - 0.5) * 0.04)
    const paint = mixed(cream, sand, tones[row * 4 + column]!)
    return {
      colour: lit(mixed(paint, moss, joint), 0.78 + grain[index]! * 0.4),
      height: smooth(0.5, 0.4, edge) * 3 + grain[index]! * 1.5,
      matt: 0.72 + joint * 0.2,
    }
  })
}
function lawn(size: number) {
  const patch = rough(size, 5, 5, 81, 4)
  const blade = rough(size, 150, 60, 91, 2)
  const [deep, bright, straw] = ['#3f8a2c', '#86c43e', '#c7d45a'].map(colour) as [Colour, Colour, Colour]
  return surface(size, size / 420, (index) => {
    const paint = mixed(
      mixed(deep, bright, smooth(0.3, 0.7, patch[index]!)),
      straw,
      smooth(0.62, 0.8, blade[index]!) * 0.5,
    )
    return { colour: lit(paint, 0.66 + blade[index]! * 0.66), height: blade[index]! * 4, matt: 0.86 }
  })
}
/** Terraced fields. V is the height, so every step has a pale wall under a planted top. */
function fields(size: number) {
  const patch = rough(size, 5, 4, 101, 4)
  const plot = lumps(size, 9, 4, 5)
  const grain = rough(size, 60, 60, 111, 3)
  const [green, wheat, vine, soil] = ['#6cab3a', '#e0cf6e', '#4d8238', '#b98a5e'].map(colour) as [
    Colour,
    Colour,
    Colour,
    Colour,
  ]
  return surface(size, size / 500, (index, u) => {
    const one = plot[index]!
    let paint = mixed(green, wheat, smooth(0.68, 0.72, one))
    const row = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 72)
    paint = mixed(paint, mixed(soil, vine, smooth(0.3, 0.6, row)), smooth(0.4, 0.36, one))
    return {
      colour: lit(paint, 0.7 + grain[index]! * 0.4 + patch[index]! * 0.25),
      height: grain[index]! * 3,
      matt: 0.92,
    }
  })
}
/** Glaze for the great jars. V runs from the foot to the lip. */
function jar(size: number, ground: string, ink: string) {
  const drip = lumps(size, 26, 1, 9)
  const pool = rough(size, 8, 6, 19, 3)
  const [base, line, bare] = [ground, ink, '#c46d4c'].map(colour) as [Colour, Colour, Colour]
  return surface(
    size,
    size / 700,
    (index, u, v) => {
      const foot = 0.15 + drip[index]! * 0.1
      let paint = lit(base, 0.82 + pool[index]! * 0.36)
      const wave = 0.5 + 0.018 * Math.sin(u * Math.PI * 2 * 12)
      for (const [at, wide] of [
        [0.34, 0.008],
        [0.37, 0.004],
        [0.66, 0.008],
        [0.69, 0.004],
        [0.9, 0.016],
      ] as const)
        paint = mixed(paint, line, smooth(wide + 0.003, wide, Math.abs(v - at)))
      const leaf = Math.abs(((u * 12) % 1) - 0.5)
      paint = mixed(paint, line, smooth(0.09, 0.08, Math.hypot(leaf * 0.36, v - wave) + leaf * 0.05))
      paint = mixed(paint, base, smooth(0.045, 0.035, Math.hypot(leaf * 0.36, v - wave)))
      const glazed = smooth(foot - 0.006, foot + 0.006, v)
      return {
        colour: mixed(lit(bare, 0.8 + pool[index]! * 0.3), paint, glazed),
        height: glazed * 5,
        matt: 0.9 - glazed * 0.74,
      }
    },
    false,
  )
}
/** Whitewash over lumpy walls, worn through to brick in places. */
function lime(size: number) {
  const patch = rough(size, 6, 6, 201, 4)
  const grain = rough(size, 50, 50, 211, 3)
  const [white, warm, brick] = ['#fbf4e4', '#ecd6b4', '#c8785a'].map(colour) as [Colour, Colour, Colour]
  return surface(size, size / 500, (index, u, v) => {
    const row = Math.floor(v * 24)
    const course = Math.max(Math.abs(v * 24 - row - 0.5), Math.abs(((u * 12 + (row % 2) * 0.5) % 1) - 0.5) * 1.02)
    const bare = smooth(0.62, 0.68, patch[index]!)
    const paint = mixed(mixed(white, warm, grain[index]! * 0.8), lit(brick, course > 0.44 ? 0.75 : 1), bare)
    return { colour: paint, height: grain[index]! * 2 - bare * 2 - (bare && course > 0.44 ? 1.5 : 0), matt: 0.88 }
  })
}
/** Dressed stone in courses, already pale with distance. */
function ashlar(size: number): TextureSource {
  const made = picture(size)
  const grain = rough(size, 9, 9, 161, 3)
  const random = seededRandom(62)
  const tones = Array.from({ length: 128 }, () => 0.93 + random() * 0.1)
  const [stone, joint] = ['#e9dcc2', '#bfb6a6'].map(colour) as [Colour, Colour]
  for (let index = 0; index < size * size; index++) {
    const [u, v] = [(index % size) / size, Math.floor(index / size) / size]
    const row = Math.floor(v * 12)
    const along = u * 6 + (row % 2) * 0.5
    const seam = Math.min((along % 1) * 2, (1 - (along % 1)) * 2, (v * 12) % 1, 1 - ((v * 12) % 1))
    const block = lit(stone, tones[(row * 7 + (Math.floor(along) % 6)) % 128]! * (0.9 + grain[index]! * 0.18))
    put(made, index, mixed(joint, block, smooth(0.03, 0.09, seam)))
  }
  return made
}
/** Rows of round roof tiles. */
function pantile(size: number) {
  const random = seededRandom(5)
  const tones = Array.from({ length: 64 }, () => random())
  const [red, pale] = ['#b9523c', '#df8f68'].map(colour) as [Colour, Colour]
  return surface(size, size / 160, (_, u, v) => {
    const [column, row] = [Math.floor(u * 8), Math.floor(v * 8)]
    const bow = Math.sin((u * 8 - column) * Math.PI)
    const lap = v * 8 - row
    const paint = lit(mixed(red, pale, tones[row * 8 + column]!), 0.55 + bow * 0.45 - smooth(0.9, 1, lap) * 0.3)
    return { colour: paint, height: bow * 6 + (1 - lap) * 2, matt: 0.85 }
  })
}

type Leaf = {
  count: number
  long: readonly [number, number]
  wide: number
  tints: readonly [string, string]
  spread?: number
}
/** A spray of leaves on nothing. */
function leaves(size: number, seed: number, { count, long: [short, tall], wide, tints, spread = 0.4 }: Leaf) {
  const random = seededRandom(seed)
  const made = picture(size)
  const [dark, light] = tints.map(colour) as [Colour, Colour]
  for (let index = 0; index < size * size; index++) put(made, index, mixed(dark, light, 0.4), 0)
  for (let leaf = 0; leaf < count; leaf++) {
    const [round, far, turn] = [random() * Math.PI * 2, Math.sqrt(random()) * spread, random() * Math.PI * 2]
    const [x, y] = [0.5 + Math.cos(round) * far, 0.5 + Math.sin(round) * far]
    const long = short + random() * (tall - short)
    const shade = 0.6 + random() * 0.55
    const tint = mixed(dark, light, random())
    const reach = Math.ceil(long * size)
    for (let down = -reach; down <= reach; down++)
      for (let across = -reach; across <= reach; across++) {
        const [px, py] = [Math.round(x * size) + across, Math.round(y * size) + down]
        if (px < 0 || py < 0 || px >= size || py >= size) continue
        const along = (across * Math.cos(turn) + down * Math.sin(turn)) / size / long
        const side = (down * Math.cos(turn) - across * Math.sin(turn)) / size / long
        if (Math.abs(along) > 1 || Math.abs(side) > wide * (1 - along * along)) continue
        put(made, py * size + px, lit(tint, shade * (Math.abs(side) < 0.04 ? 1.15 : 1)))
      }
  }
  return made
}
/** Blades that rise from the picture's foot. With `flowers`, some of them end in one. */
function blades(
  size: number,
  seed: number,
  count: number,
  tints: readonly [string, string],
  flowers: readonly string[] = [],
) {
  const random = seededRandom(seed)
  const made = picture(size)
  const [dark, light] = tints.map(colour) as [Colour, Colour]
  for (let index = 0; index < size * size; index++) put(made, index, mixed(dark, light, 0.5), 0)
  const dot = (x: number, y: number, reach: number, one: Colour) => {
    for (let down = -reach; down <= reach; down++)
      for (let across = -reach; across <= reach; across++) {
        const [px, py] = [Math.round(x + across), Math.round(y + down)]
        if (across * across + down * down <= reach * reach && px >= 0 && py >= 0 && px < size && py < size)
          put(made, py * size + px, one)
      }
  }
  for (let blade = 0; blade < count; blade++) {
    const [x, lean] = [0.08 + random() * 0.84, (random() - 0.5) * 0.5]
    const flower = flowers.length > 0 && blade > count - 8
    const tall = (flower ? 0.62 + random() * 0.24 : 0.35 + random() * 0.6) * (1 - Math.abs(x - 0.5) * 0.7)
    const thick = (flower ? 0.007 : 0.012 + random() * 0.013) * size
    const tint = mixed(dark, light, random())
    for (let step = 0; step < size * tall; step++) {
      const share = step / (size * tall)
      const at = (x + lean * share * share * tall) * size
      const half = Math.max(flower ? thick : thick * (1 - share), 0.8)
      for (let across = Math.floor(at - half); across <= at + half; across++)
        if (across >= 0 && across < size) put(made, step * size + across, lit(tint, 0.5 + share * 0.65))
    }
    if (!flower) continue
    const [fx, fy] = [(x + lean * tall) * size, tall * size]
    const petal = colour(flowers[blade % flowers.length]!)
    for (let one = 0; one < 9; one++) {
      const angle = (one / 9) * Math.PI * 2
      dot(
        fx + Math.cos(angle) * size * 0.05,
        fy + Math.sin(angle) * size * 0.042,
        size * 0.021,
        lit(petal, one % 2 ? 1 : 0.86),
      )
    }
    dot(fx, fy, size * 0.024, colour('#f5dc5c'))
  }
  return made
}
/** Grass that hangs over the edge. V is 1 where it grows and its blades end lower down. */
function fringe(size: number) {
  const random = seededRandom(15)
  const made = picture(size)
  const [dark, light] = ['#3c8a2a', '#9bd648'].map(colour) as [Colour, Colour]
  for (let index = 0; index < size * size; index++) put(made, index, mixed(dark, light, 0.5), 0)
  for (let blade = 0; blade < 230; blade++) {
    const x = random()
    const long = (0.4 + random() ** 1.6 * 0.6) * (0.75 + 0.25 * Math.sin(x * Math.PI * 2 * 3))
    const tint = mixed(dark, light, clamp(blade / 230 + (random() - 0.5) * 0.4))
    const wide = 0.011 + random() * 0.012
    for (let step = 0; step < size * long; step++) {
      const share = step / (size * long)
      const half = Math.max(wide * (1 - share ** 2) * size, 0.7)
      const at = (x + Math.sin(share * 1.6 + blade) * 0.012) * size
      for (let across = Math.floor(at - half); across <= at + half; across++)
        put(made, (size - 1 - step) * size + (((across % size) + size) % size), lit(tint, 1.08 - share * 0.4))
    }
  }
  return made
}

/** An island's side, from its shore at V 0: a pale beach, terraces, white villages and bare rock on top. */
function isles(size: number): TextureSource[] {
  const made = picture(size)
  const patch = rough(size, 14, 9, 141, 3)
  const grain = rough(size, 60, 40, 142, 2)
  const random = seededRandom(52)
  const [shore, green, dry, rock, white, roof] = ['#f0dcae', '#5f9a48', '#c2ae62', '#a88f78', '#fffaf0', '#c8674a'].map(
    colour,
  ) as [Colour, Colour, Colour, Colour, Colour, Colour]
  for (let index = 0; index < size * size; index++) {
    const up = Math.floor(index / size) / size
    const one = patch[index]!
    const step = (up * 26 + one * 1.6) % 1
    let paint = mixed(green, dry, smooth(0.5, 0.62, one))
    paint = lit(paint, step < 0.24 ? 0.66 : 1)
    paint = mixed(paint, rock, smooth(0.66, 0.8, up + (one - 0.5) * 0.5))
    paint = mixed(shore, paint, smooth(0.03, 0.06, up + (one - 0.5) * 0.03))
    put(made, index, lit(paint, 0.75 + grain[index]! * 0.4))
  }
  for (let village = 0; village < 7; village++) {
    const [x, y] = [random() * size, (0.1 + random() * 0.4) * size]
    for (let home = 0; home < 16; home++) {
      const [left, foot] = [Math.floor(x + (random() - 0.5) * size * 0.09), Math.floor(y + random() * size * 0.05)]
      const [wide, tall] = [2 + Math.floor(random() * 4), 3 + Math.floor(random() * 3)]
      for (let down = 0; down < tall + 2; down++)
        for (let across = 0; across < wide; across++)
          put(made, (foot + down) * size + ((left + across + size) % size), down < tall ? white : roof)
    }
  }
  // Three steps of haze: the look's own fog is too thin to part one row of islands from the next.
  const air = colour('#b4d6e6')
  return [0.3, 0.52, 0.72].map((haze) => {
    const far = picture(size)
    for (let index = 0; index < size * size; index++) {
      const seen = made.bytes.subarray(index * 4, index * 4 + 3) as unknown as Colour
      put(far, index, mixed(lit(seen, 1.12), air, haze))
    }
    return far
  })
}
/** Open sea: long soft bands of light and deep water. */
function sea(size: number) {
  const [long, small] = [rough(size, 3, 16, 151, 3), rough(size, 10, 60, 152, 2)]
  const [deep, pale] = ['#1f6fa8', '#5fb4d2'].map(colour) as [Colour, Colour]
  return surface(size, 0.2, (index) => {
    const light = long[index]! * 0.7 + small[index]! * 0.3
    return { colour: mixed(deep, pale, smooth(0.3, 0.75, light)), height: 0, matt: 0.6 }
  })
}

export function paintPictures(sharp: boolean): Record<string, TextureSource> {
  const size = sharp ? 1 : 0.5
  const all = {
    clay: clay(2048 * size),
    frieze: frieze(1024 * size),
    aqua: seaTiles(512),
    flags: flags(1024 * size),
    lawn: lawn(1024 * size),
    fields: fields(1024 * size),
    'jar-blue': jar(512, '#2f63c4', '#f6f0de'),
    'jar-milk': jar(512, '#f4eedd', '#2a55b8'),
    'jar-green': jar(512, '#2ea59a', '#f6f0de'),
    lime: lime(512),
    pantile: pantile(512),
    sea: sea(512),
  }
  const pictures: Record<string, TextureSource> = {
    'sky-colour': paintSky(),
    ...Object.fromEntries(isles(1024).map((made, step) => [`isle-${step}-colour`, made])),
    'olive-colour': leaves(256, 9, { count: 190, long: [0.05, 0.09], wide: 0.24, tints: ['#5f7d4a', '#b6c795'] }),
    'cypress-colour': leaves(256, 10, { count: 260, long: [0.05, 0.1], wide: 0.2, tints: ['#1f5236', '#4f8a48'] }),
    'bush-colour': leaves(256, 12, { count: 170, long: [0.05, 0.08], wide: 0.5, tints: ['#3f8a35', '#8fca4a'] }),
    'tuft-colour': blades(256, 13, 46, ['#3f8f2c', '#a5dc4e']),
    'bloom-colour': blades(256, 14, 34, ['#3f8f2c', '#93cf48'], ['#ffffff', '#4a6cf0', '#ffffff', '#b98cf0']),
    'ashlar-colour': ashlar(512),
    'fringe-colour': fringe(512),
  }
  for (const [name, maps] of Object.entries(all))
    for (const [kind, made] of Object.entries(maps)) pictures[name + '-' + kind] = made
  return pictures
}
