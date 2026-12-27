import { builtScene } from '@automataframework/3d/scene'
import type { Environment } from '../environment/schema.ts'
import {
  loadAssetBundle,
  requestLoad,
  type PrepareLoad,
  type Simulation,
  type AssetServer,
} from '@automataframework/core'
import { readBuiltWorld } from './read.ts'

export function loadEnvironment(assets: AssetServer, id: string) {
  return loadAssetBundle(assets, id, async (read) => {
    const { built, light, files, root } = await builtScene(read, id, ['world.json', 'colliders.json'])
    const world = readBuiltWorld(files[root + 'world.json'], files[root + 'colliders.json'])
    return { world, built, light }
  })
}

export function crossPortal(simulation: Simulation, portal: Environment['portals'][number]) {
  if (typeof portal.to === 'string') return portal.to
  requestLoad(simulation, portal.to.environment)
  return portal.to.sector
}

export function environmentLoader(
  assets: AssetServer,
  show: (environment: Awaited<ReturnType<typeof loadEnvironment>>) => void,
): PrepareLoad {
  return async (id) => {
    const environment = await loadEnvironment(assets, id)
    return { activate: () => show(environment), release: environment.release }
  }
}
