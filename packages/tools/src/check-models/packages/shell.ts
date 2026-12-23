import { cameraKindsFor } from '../models.ts'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Extension } from '@automataframework/core'
import type { ZodType } from 'zod'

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
 * so `automata check` checks them as the running game does. The optional 3D package supplies camera settings separately.
 */
export async function shellKindsFor(
  cwd: string,
  extensions: readonly Extension[] = [],
): Promise<Record<string, ZodType>> {
  const cameras = await cameraKindsFor(cwd)
  const shell = findShell(cwd)
  if (!shell) return cameras
  const entry = [join(shell, 'dist/kinds.js'), join(shell, 'src/kinds.ts')].find((file) => existsSync(file))
  if (!entry) return cameras
  const loaded = (await import(pathToFileURL(entry).href)) as {
    shellKindsWith?(extensions: readonly Extension[]): Record<string, ZodType>
    shellKinds?: Record<string, ZodType>
  }
  return { ...cameras, ...(loaded.shellKindsWith?.(extensions) ?? loaded.shellKinds) }
}
