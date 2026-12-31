import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { paintedLightStroke } from '@automataframework/3d/scene'
import { uniqueIds } from '@automataframework/core'
import { z } from 'zod'
import { local } from '../../asset-settings/local.ts'

const listing = z.object({
  content: z.array(z.object({ id: z.string(), kind: z.string(), path: z.string().optional() })),
})
const scenePaint = z.object({ paintedLight: paintedLightStroke.array().max(4096).superRefine(uniqueIds).optional() })

export function sceneStrokes(cwd: string, plan: string) {
  const root = join(cwd, 'public')
  const manifest = local(root, 'automata.json')
  if (!existsSync(manifest)) return
  const { content } = listing.parse(JSON.parse(readFileSync(manifest, 'utf8')))
  const scenes = content.filter(({ kind }) => kind === 'scene3D')
  const single = scenes.length === 1 && content.filter(({ kind }) => kind === 'sectors3D').length === 1
  const entry = single ? scenes[0] : scenes.find(({ id }) => id === plan)
  if (!entry?.path || !/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(entry.path) || entry.path.split('/').includes('..')) return
  const file = local(root, entry.path)
  // A geometry-only build can run before the other game files have been copied.
  if (!existsSync(file)) return
  return scenePaint.parse(JSON.parse(readFileSync(file, 'utf8'))).paintedLight
}
