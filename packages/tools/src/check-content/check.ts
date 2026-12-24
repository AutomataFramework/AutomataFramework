import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ContentProblem, Problem } from '@automataframework/core'
import { decodePng } from '@automataframework/art'
import { checkPixelArt, type PixelArtMark } from '@automataframework/art/pixels'

/** A picture has no lines, so its problem is printed at the first one. */
export const atPicture = ({ file, message, fix }: ContentProblem): Problem => ({ file, line: 1, message, fix })

/** Walk local game files only. Marks are the authority, including for missing pictures. */
export function pixelProblems(root: string, folder = ''): ContentProblem[] {
  const directory = join(root, folder)
  if (!existsSync(directory) || lstatSync(directory).isSymbolicLink()) return []
  const entries = readdirSync(directory, { withFileTypes: true })
  return entries.flatMap((entry): ContentProblem[] => {
    const path = folder ? folder + '/' + entry.name : entry.name
    if (entry.isDirectory()) return pixelProblems(root, path)
    if (!path.endsWith('.art.json')) return []
    const name = entry.name.slice(0, -9)
    const picture = entries.find((item) => item.name.slice(0, -4) === name && item.name.toLowerCase().endsWith('.png'))
    const file = path.slice(0, -entry.name.length) + (picture?.name ?? name + '.png')
    try {
      if (!entry.isFile() || !picture?.isFile()) throw Error()
      const mark: PixelArtMark = JSON.parse(readFileSync(join(root, path), 'utf8'))
      if (!Number.isFinite(mark.cell)) throw Error()
      return checkPixelArt(decodePng(readFileSync(join(root, file))), mark).map(({ message, fix }) => ({
        file,
        path: [],
        message,
        fix,
      }))
    } catch {
      return [
        {
          file: path,
          path: [],
          message: 'The pixel-art mark or its PNG is invalid.',
          fix: 'Check the local PNG, maxColours, cell and optional palette.',
        },
      ]
    }
  })
}
