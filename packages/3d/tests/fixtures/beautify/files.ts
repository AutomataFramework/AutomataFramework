import { heroFiles } from '../../lib/figure-fixture.ts'
import { statue } from '../../features/splat-surface/statue.ts'
export function roomFiles() {
  return heroFiles('mesh').set('robot.glb', statue())
}
