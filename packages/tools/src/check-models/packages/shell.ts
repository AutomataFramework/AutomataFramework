import { cameraKindsFor } from '../models.ts'
import { sceneKinds2DFor } from '../scene-2d.ts'
import type { KindMap } from '../read-model.ts'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { ContentKind, Extension } from '@automataframework/core'

/**
 * The shell's folder: the one installed beside the game, else the one next to these tools (in this repo's own
 * tests); undefined when the game has no shell.
 */
export function findShell(cwd: string): string | undefined {
  const tries: (() => string)[] = [
    () => dirname(createRequire(join(cwd, 'package.json')).resolve('@automataframework/shell/package.json')),
    () => fileURLToPath(new URL('../../../../shell/', import.meta.url)),
  ]
  for (const folder of tries) {
    try {
      const found = folder()
      if (existsSync(join(found, 'package.json'))) return found
    } catch {
      // Not installed there; try the next place.
    }
  }
  return undefined
}

/**
 * The shell's kinds of content file (screen, hud, flow, theme, credits, page), read from its Node-safe `kinds` entry,
 * so `automata check` checks them as the running game does. The 2D and 3D packages beside the game add theirs.
 */
export async function shellKindsFor(
  cwd: string,
  extensions: readonly Extension[] = [],
  components2D?: Record<string, ContentKind['schema']>,
): Promise<KindMap> {
  const drawing = { ...(await cameraKindsFor(cwd)), ...(await sceneKinds2DFor(cwd, components2D)) }
  const shell = findShell(cwd)
  if (!shell) return drawing
  const entry = [join(shell, 'dist/kinds.js'), join(shell, 'src/kinds.ts')].find((file) => existsSync(file))
  if (!entry) return drawing
  const loaded = (await import(pathToFileURL(entry).href)) as {
    shellKindsWith?(extensions: readonly Extension[]): KindMap
    shellKinds?: KindMap
  }
  return { ...drawing, ...(loaded.shellKindsWith?.(extensions) ?? loaded.shellKinds) }
}
