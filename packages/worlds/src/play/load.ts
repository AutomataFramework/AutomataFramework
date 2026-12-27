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

/** Load a world with its built geometry and lighting.
 * @param assets - Game asset server.
 * @param id - Environment id.
 * @example `loadEnvironment(assets, 'garden')`
 */
export function loadEnvironment(assets: AssetServer, id: string) {
  return loadAssetBundle(assets, id, async (read) => {
    const { built, light, files, root } = await builtScene(read, id, ['world.json', 'colliders.json'])
    const world = readBuiltWorld(files[root + 'world.json'], files[root + 'colliders.json'])
    return { world, built, light }
  })
}

/**
 * Returns the destination sector and requests a load for an external portal.
 * @param simulation - Simulation requesting the load.
 * @param portal - Portal being crossed.
 */
export function crossPortal(simulation: Simulation, portal: Environment['portals'][number]) {
  if (typeof portal.to === 'string') return portal.to
  requestLoad(simulation, portal.to.environment)
  return portal.to.sector
}

/**
 * Creates a load handler that displays the prepared environment.
 * @param assets - Asset service for environment data.
 * @param show - Receives the loaded environment.
 */
export function environmentLoader(
  assets: AssetServer,
  show: (environment: Awaited<ReturnType<typeof loadEnvironment>>) => void,
): PrepareLoad {
  return async (id) => {
    const environment = await loadEnvironment(assets, id)
    return { activate: () => show(environment), release: environment.release }
  }
}
