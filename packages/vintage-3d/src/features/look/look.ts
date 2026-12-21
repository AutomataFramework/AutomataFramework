import { pipeline3D } from '../pipeline/pipeline.ts'
import { palette3D } from '../palette/palette.ts'
import { vintageDefaults3D, type VintageSettings3D } from '../settings/settings.ts'

export function vintageLook3D(options: Partial<VintageSettings3D> = {}) {
  const settings = { ...vintageDefaults3D }
  function update(changes: Partial<VintageSettings3D>) {
    if (changes.palette !== undefined) palette3D(changes.palette)
    Object.assign(settings, changes)
  }
  update(options)
  return { ...pipeline3D(settings), update }
}
