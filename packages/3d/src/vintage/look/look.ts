import { pipeline3D } from './pipeline.ts'
import { adapter3D } from '../settings/adapter.ts'
export function vintageLook3D(options: Parameters<typeof adapter3D>[0] = {}) {
  const { settings, ...adapter } = adapter3D(options)
  return { ...pipeline3D(settings), ...adapter }
}
