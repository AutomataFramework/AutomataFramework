import { type ContentKind, kind } from '@automataframework/core'
import {
  type Appearance3D,
  type AppearanceInput3D,
  colour,
  nameRecords,
  recipeSchema3D,
  validateRecipe,
  withoutOutfit,
} from './schema.ts'
import { loadPalette3D, nearestColour3D, resurrect64, type Palette3D } from '@automataframework/build-3d'
export const palette3D = resurrect64
export const nearestPalette3D = (hex: string) => nearestColour3D(palette3D, hex)
/** Format 2 had a second name for the Resurrect 64 palette. */
function withOnePaletteName(file: unknown) {
  return (file as { colours?: unknown }).colours === 'automata' ? { ...(file as object), colours: 'resurrect64' } : file
}

export function kindFor(directory = '.', use?: (palette: Palette3D) => void): ContentKind<Appearance3D> {
  const schema = recipeSchema3D.superRefine((recipe, context) => {
    if (recipe.colours === 'custom') return
    let palette: Palette3D
    try {
      palette = typeof recipe.colours === 'string' ? resurrect64 : loadPalette3D(recipe.colours.palette, directory)
    } catch (error) {
      context.addIssue({
        code: 'custom',
        path: ['colours', 'palette'],
        message: error instanceof Error ? error.message : 'Check the palette file.',
      })
      return
    }
    use?.(palette)
    const paletteName = typeof recipe.colours === 'string' ? 'Resurrect 64' : recipe.colours.palette
    function check(hex: string, ...path: (string | number)[]) {
      if (colour.safeParse(hex).success && !palette.includes(hex.toLowerCase()))
        context.addIssue({
          code: 'custom',
          path,
          message: `${hex} is outside ${paletteName}. The nearest colour is ${nearestColour3D(palette, hex)}.`,
        })
    }
    if (recipe.skin !== 'source') check(recipe.skin, 'skin')
    for (const [index, garment] of recipe.outfit.entries())
      for (const [name, hex] of Object.entries(garment.fabric)) check(hex, 'outfit', index, 'fabric', name)
    check(recipe.hair.base, 'hair', 'base')
    check(recipe.hair.highlight, 'hair', 'highlight')
  })
  return kind({
    name: 'appearance3D',
    format: 4,
    path: 'content/{id}.json',
    schema,
    upgrades: { 2: withOnePaletteName, 3: nameRecords },
    explain: withoutOutfit,
  })
}
export const appearanceKinds3D = { appearance3D: kindFor() }
export const appearanceSchema3D = appearanceKinds3D.appearance3D.schema
export const appearanceKindsFor3D = (directory: string) => ({ appearance3D: kindFor(directory) })

export function validateAppearance3D(
  input: unknown,
  file = 'appearance3D.json',
  directory = file.slice(0, Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')) + 1) || '.',
) {
  return validateRecipe(kindFor(directory), input, file)
}

export function appearance3D(data: AppearanceInput3D) {
  const result = validateAppearance3D(data)
  if (result.ok) return result.value
  throw Object.assign(new Error(result.problems.map(({ message }) => message).join('\n')), {
    problems: result.problems,
  })
}
