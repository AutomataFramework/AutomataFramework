import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createContext, provide, release, loadGame } from '@automataframework/core'
import { loadPhysics3D } from '@automataframework/physics'
import { shellKinds } from '../../../../shell/src/kinds.ts'
import { extensions } from '../../../src/features/settings/settings.ts'
import { lanternYard } from '../../../src/game.ts'

export const start = { players: 1, seed: 17 }
export async function yard(check: (game: ReturnType<typeof lanternYard>) => void) {
  const own = createContext()
  try {
    const loaded = await loadGame((path) => readFile(join(import.meta.dirname, '../../../public', path), 'utf8'), own, {
      extensions,
      kinds: shellKinds,
    })
    if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
    const game = lanternYard(await loadPhysics3D())
    provide(own, () => check(game))
  } finally {
    release(own)
  }
}
