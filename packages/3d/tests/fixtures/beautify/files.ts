import { files } from '../../features/figures/files.ts'
import { statue } from '../../features/splat-surface/statue.ts'
export function roomFiles() {
  const data = files('mesh')
  return new Map([
    ['hero.json', data.get('hero.json')!],
    ['bendy.glb', data.get('bendy.glb')!],
    ['robot.glb', statue()],
  ])
}
