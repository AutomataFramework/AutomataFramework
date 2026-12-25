import { builtScene3D } from '@automataframework/3d/scene'
import type { Environment3D } from '../environment/schema.ts'
import {
  loadAssetBundle,
  requestLoad,
  type PrepareLoad,
  type Simulation,
  type AssetServer,
} from '@automataframework/core'
import { readBuiltWorld3D } from './read.ts'

export function loadEnvironment3D(assets: AssetServer, id: string) {
  return loadAssetBundle(assets, id, async (read) => {
    const { built, light, files, root } = await builtScene3D(read, id, ['world.json', 'colliders.json'])
    const world = readBuiltWorld3D(files[root + 'world.json'], files[root + 'colliders.json'])
    return { world, built, light }
  })
}

export function crossPortal3D(simulation: Simulation, portal: Environment3D['portals'][number]) {
  if (typeof portal.to === 'string') return portal.to
  requestLoad(simulation, portal.to.environment)
  return portal.to.sector
}

export function environmentLoader3D(
  assets: AssetServer,
  show: (environment: Awaited<ReturnType<typeof loadEnvironment3D>>) => void,
): PrepareLoad {
  return async (id) => {
    const environment = await loadEnvironment3D(assets, id)
    return { activate: () => show(environment), release: environment.release }
  }
}
