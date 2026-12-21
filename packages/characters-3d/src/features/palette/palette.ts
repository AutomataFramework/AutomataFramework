import type { z } from 'zod'
import { colour, recipeSchema3D, validateRecipe } from '../appearance-schema/schema.ts'

// Resurrect 64 in inspection order. Ties keep the first swatch.
export const palette3D = Object.freeze(
  `2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2
   c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b
   fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954
   4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73
   91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
   0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6
   8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f
   cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0`
    .split(/\s+/)
    .map((hex) => '#' + hex),
)

// Convert sRGB to Oklab so equal distances have a similar visual weight.
function oklab(hex: string) {
  const linear = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  const red = linear(1),
    green = linear(3),
    blue = linear(5)
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ] as const
}

const swatches = palette3D.map(oklab)
export function nearestPalette3D(hex: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Write the colour as #rrggbb.')
  const [lightness, a, b] = oklab(hex)
  let nearest = 0
  let best = Infinity
  for (const [index, [light, greenRed, blueYellow]] of swatches.entries()) {
    const distance = (lightness - light) ** 2 + (a - greenRed) ** 2 + (b - blueYellow) ** 2
    if (distance < best) {
      best = distance
      nearest = index
    }
  }
  return palette3D[nearest]!
}

export const appearanceSchema3D = recipeSchema3D.superRefine((recipe, context) => {
  if (recipe.colours !== 'automata') return
  function check(hex: string, ...path: string[]) {
    if (colour.safeParse(hex).success && !palette3D.includes(hex.toLowerCase()))
      context.addIssue({
        code: 'custom',
        path,
        message: `${hex} is outside Resurrect 64. The nearest colour is ${nearestPalette3D(hex)}.`,
      })
  }
  if (recipe.skin !== 'source') check(recipe.skin, 'skin')
  for (const [name, hex] of Object.entries(recipe.garment.fabric)) check(hex, 'garment', 'fabric', name)
  check(recipe.hair.base, 'hair', 'base')
  check(recipe.hair.highlight, 'hair', 'highlight')
})
export const appearanceKinds3D = { appearance3D: appearanceSchema3D }

export function validateAppearance3D(input: unknown, file = 'appearance3D.json') {
  return validateRecipe(appearanceSchema3D, input, file)
}

export function appearance3D(data: z.input<typeof appearanceSchema3D>) {
  const result = validateAppearance3D(data)
  if (result.ok) return result.value
  throw Object.assign(new Error(result.problems.map(({ message }) => message).join('\n')), {
    problems: result.problems,
  })
}
