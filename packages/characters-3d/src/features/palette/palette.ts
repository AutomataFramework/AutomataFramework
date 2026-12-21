import type { z } from 'zod'
import { colour, recipeSchema3D, validateRecipe } from '../appearance-schema/schema.ts'
import { loadPalette3D, nearestColour3D, resurrect64, type Palette3D } from '@automataframework/build-3d'
export const palette3D = resurrect64
export const nearestPalette3D = (hex: string) => nearestColour3D(palette3D, hex)
export function schemaFor(directory = '.', use?: (palette: Palette3D) => void) {
  return recipeSchema3D.superRefine((recipe, context) => {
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
}
export const appearanceSchema3D = schemaFor()
export const appearanceKinds3D = { appearance3D: appearanceSchema3D }
export const appearanceKindsFor3D = (directory: string) => ({ appearance3D: schemaFor(directory) })

export function validateAppearance3D(
  input: unknown,
  file = 'appearance3D.json',
  directory = file.slice(0, Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')) + 1) || '.',
) {
  return validateRecipe(schemaFor(directory), input, file)
}

export function appearance3D(data: z.input<typeof appearanceSchema3D>) {
  const result = validateAppearance3D(data)
  if (result.ok) return result.value
  throw Object.assign(new Error(result.problems.map(({ message }) => message).join('\n')), {
    problems: result.problems,
  })
}
