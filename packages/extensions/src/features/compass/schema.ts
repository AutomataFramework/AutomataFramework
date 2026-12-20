import type { LinkCheck } from '@automataframework/core'
import { z } from 'zod'
import { id } from '../../lib/tab.ts'

export const compassItem = z.looseObject({
  type: z.literal('compass'),
  where: z.literal('top'),
  map: id.optional(),
  plane: z
    .object({
      origin3D: z.object({ x: z.number(), y: z.number(), z: z.number() }),
      scale: z.number().positive(),
    })
    .optional(),
})

const locations = new WeakMap<object, { map: string; line: number }[]>()
export const mapLinks: LinkCheck = {
  kind: 'hud',
  locate(file, lineOf) {
    const links: { map: string; line: number }[] = []
    const { items } = file as { items: { type: string; map?: string }[] }
    for (const [index, item] of items.entries()) {
      if (item.type === 'compass' && item.map) links.push({ map: item.map, line: lineOf(['items', index, 'map']) })
    }
    locations.set(file, links)
  },
  problems({ manifest, files }) {
    const maps = new Set(manifest.content.filter((entry) => entry.kind === 'map').map((entry) => entry.id))
    return manifest.content
      .filter((entry) => entry.kind === 'hud')
      .flatMap((entry) =>
        (locations.get(files[entry.id] as object) ?? [])
          .filter((link) => !maps.has(link.map))
          .map(({ map, line }) => ({
            file: entry.path,
            line,
            message: `No map file named "${map}" is listed.`,
            fix: 'Set "map" to the id of a listed map file.',
          })),
      )
  },
}
