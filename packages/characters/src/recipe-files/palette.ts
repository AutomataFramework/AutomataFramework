import { baseFigureTemplate } from '../recipe/template.ts'
import type { z } from 'zod'
import { listedPalette } from '../recipe/files.ts'
import { id } from '../recipe/outfit.ts'
import { type ContentKind, kind } from '@automataframework/core'
import {
  type Appearance,
  type AppearanceFile,
  appearanceFileSchema,
  hair,
  outfit,
  type AppearanceInput3D,
  colour,
  nameRecords,
  recipeSchema3D,
} from '../recipe/schema.ts'
import { validateRecipe, withoutOutfit } from './validate.ts'
import {
  readPalette3D,
  loadPalette3D,
  nearestColour,
  resurrect64,
  type Palette3D,
} from '@automataframework/world-builder'
/** Provides the Resurrect 64 swatches for character painting. */
export const palette3D = resurrect64
/**
 * Finds the palette colour closest to a supplied colour.
 * @param hex - Hexadecimal source colour.
 */
export const nearestPalette = (hex: string) => nearestColour(palette3D, hex)
/** Format 2 had a second name for the Resurrect 64 palette. */
function withOnePaletteName(file: unknown) {
  return (file as { colours?: unknown }).colours === 'automata' ? { ...(file as object), colours: 'resurrect64' } : file
}

function recipePalette(name: string, directory: string) {
  if (name === 'resurrect64' || !id.safeParse(name).success) return loadPalette3D(name, directory)
  const colours = listedPalette(directory, name, resurrect64)
  const result = readPalette3D(colours)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}

function paletteCheck(directory = '.', use?: (palette: Palette3D) => void) {
  return (recipe: AppearanceFile, context: z.RefinementCtx) => {
    if (recipe.colours === 'custom') return
    let palette: Palette3D
    try {
      palette = typeof recipe.colours === 'string' ? resurrect64 : recipePalette(recipe.colours.palette, directory)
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
          message: `${hex} is outside ${paletteName}. The nearest colour is ${nearestColour(palette, hex)}.`,
        })
    }
    if (recipe.skin !== 'source') check(recipe.skin, 'skin')
    if (typeof recipe.outfit !== 'string')
      for (const [index, garment] of recipe.outfit.entries())
        for (const [name, hex] of Object.entries(garment.fabric)) check(hex, 'outfit', index, 'fabric', name)
    if (typeof recipe.hair === 'string') return
    check(recipe.hair.base, 'hair', 'base')
    check(recipe.hair.highlight, 'hair', 'highlight')
  }
}
function appearanceKind<Value>(schema: z.ZodType<Value>): ContentKind<Value> {
  return kind({
    name: 'appearance3D',
    format: 4,
    path: 'content/{id}.json',
    schema,
    upgrades: { 2: withOnePaletteName, 3: nameRecords },
    explain: withoutOutfit,
  })
}
export function kindFor(directory = '.', use?: (palette: Palette3D) => void): ContentKind<Appearance> {
  return appearanceKind(recipeSchema3D.superRefine(paletteCheck(directory, use)))
}
/**
 * Creates character content kinds with directory-relative palette checks.
 * @param directory - Base for palette references.
 */
export const appearanceKindsFor = (directory: string) => ({
  baseFigureTemplate3D: baseFigureTemplate,
  appearance3D: appearanceKind(appearanceFileSchema.superRefine(paletteCheck(directory))),
  outfit3D: outfit,
  hair3D: hair,
})
/** Groups the default character appearance content kinds. */
export const appearanceKinds = appearanceKindsFor('.')
/** Validates the fields of an appearance recipe. */
export const appearanceSchema = appearanceKinds.appearance3D.schema

/**
 * Checks an appearance and its palette references.
 * @param input - Appearance data to read.
 * @param file - Source path for diagnostics.
 * @param directory - Base for relative palette files.
 */
export function validateAppearance(
  input: unknown,
  file = 'appearance3D.json',
  directory = file.slice(0, Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')) + 1) || '.',
) {
  return validateRecipe(kindFor(directory), input, file, directory)
}

/**
 * Reads a character appearance content value.
 * @param data - Appearance file data.
 */
export function appearance(data: AppearanceInput3D) {
  const result = validateAppearance(data)
  if (result.ok) return result.value
  throw Object.assign(new Error(result.problems.map(({ message }) => message).join('\n')), {
    problems: result.problems,
  })
}
