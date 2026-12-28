import { baseFigureTemplate } from '../recipe/template.ts'
import type { z } from 'zod'
import { listed, readText, readJson } from './files.ts'
import { id } from '../recipe-outfit/outfit.ts'
import {
  type ContentKind,
  type FolderFiles,
  type Manifest,
  kind,
  palette as paletteKind,
  memoryFolder,
} from '@automataframework/core'
import {
  type AppearanceFile,
  appearanceFileSchema,
  hair,
  outfit,
  type AppearanceInput3D,
  colour,
  nameRecords,
  recipeSchema3D,
} from '../recipe/schema.ts'
import { readRecipe, validateRecipe, withoutOutfit } from './validate.ts'
import { readPalette3D, nearestColour, resurrect64, type Palette3D } from '@automataframework/world-builder/pictures'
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

type Palettes = Map<string, Palette3D | Error>

async function loadColours(project: FolderFiles, value: unknown, palettes: Palettes) {
  const name = (value as { colours?: { palette?: unknown } } | null)?.colours?.palette
  if (typeof name !== 'string' || name === 'resurrect64' || palettes.has(name)) return
  const byId = id.safeParse(name).success
  try {
    if (!byId && !/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(name)) throw Error('Choose a local palette JSON file.')
    const source = byId ? (await listed(project, paletteKind, name)).colours : await readText(project, name)
    const result = readPalette3D(source, name)
    if (!result.ok) {
      const { line, message } = result.problems[0]!
      throw Error(name + ' line ' + line + '. ' + message)
    }
    palettes.set(name, result.value)
  } catch (error) {
    const message = byId
      ? 'Cannot read palette "' + name + '". Check its file and listing in automata.json.'
      : error instanceof Error && !('code' in error)
        ? error.message
        : 'Choose a local palette JSON file without symbolic links.'
    palettes.set(name, Error(message))
  }
}

function paletteCheck(palettes: Palettes, use?: (palette: Palette3D) => void) {
  return (recipe: AppearanceFile, context: z.RefinementCtx) => {
    if (recipe.colours === 'custom') return
    const name = typeof recipe.colours === 'string' ? recipe.colours : recipe.colours.palette
    const palette = name === 'resurrect64' ? resurrect64 : palettes.get(name)
    if (!palette || palette instanceof Error) {
      context.addIssue({
        code: 'custom',
        path: ['colours', 'palette'],
        message: palette?.message ?? 'Check the palette file.',
      })
      return
    }
    use?.(palette)
    const paletteName = typeof recipe.colours === 'string' ? 'Resurrect 64' : recipe.colours.palette
    const check = (hex: string, ...path: (string | number)[]) => {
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
        for (const [part, hex] of Object.entries(garment.fabric)) check(hex, 'outfit', index, 'fabric', part)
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
export function kindFor(project: FolderFiles, use?: (palette: Palette3D) => void) {
  return async (value: unknown) => {
    const palettes: Palettes = new Map()
    await loadColours(project, value, palettes)
    return appearanceKind(recipeSchema3D.superRefine(paletteCheck(palettes, use)))
  }
}

const kinds = (palettes: Palettes) => ({
  baseFigureTemplate3D: baseFigureTemplate,
  appearance3D: appearanceKind(appearanceFileSchema.superRefine(paletteCheck(palettes))),
  outfit3D: outfit,
  hair3D: hair,
})
/** Groups the default character appearance content kinds. */
export const appearanceKinds = kinds(new Map())

/**
 * Creates synchronous content kinds with the palettes used by the listed appearances.
 * @param project - The game's public files.
 * @param content - Entries in the project manifest.
 */
export async function appearanceKindsFor(project: FolderFiles, content: Manifest['content']) {
  const palettes: Palettes = new Map()
  await Promise.all(
    content
      .filter((entry) => entry?.kind === 'appearance3D')
      .map(async (entry) => {
        const value = await readJson(project, entry.path).catch(() => undefined)
        await loadColours(project, value, palettes)
      }),
  )
  return kinds(palettes)
}
/** Validates the fields of an appearance recipe. */
export const appearanceSchema = appearanceKinds.appearance3D.schema

/**
 * Checks an appearance and its palette references.
 * @param input - Appearance data to read.
 * @param file - Source path for diagnostics.
 * @param project - The game's public files, including referenced hair, outfits and palettes.
 */
export function validateAppearance(input: unknown, file = 'appearance3D.json', project: FolderFiles = memoryFolder()) {
  return validateRecipe(kindFor(project), input, file, project)
}

/**
 * Reads a character appearance content value.
 * @param data - Appearance file data.
 */
export function appearance(data: AppearanceInput3D) {
  const result = readRecipe(
    appearanceKind(recipeSchema3D.superRefine(paletteCheck(new Map()))),
    data,
    'appearance3D.json',
    () => 1,
  )
  if (result.ok) return result.value
  throw Object.assign(new Error(result.problems.map(({ message }) => message).join('\n')), {
    problems: result.problems,
  })
}
