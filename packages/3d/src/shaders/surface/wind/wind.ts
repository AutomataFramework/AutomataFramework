import { float, vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import type { Pair, Row, Scalar, Triple } from '../../shared/records.ts'

type Phase = { context: ShaderContext; height: Scalar; plant?: Triple | undefined; previous?: Row }

// Instances store phase and flexibility in pigment.xy. Cloth cards use their rest height.
export function windSway(position: Row, phase: Phase) {
  const { context, height, plant, previous = position } = phase
  if (!context.choice.features.includes('WIND')) return { world: position, priorPoint: previous.xyz }
  function displace(point: Row, prior: boolean): Row {
    const sample = (name: string) => (context.globals(name) as Pair)[prior ? 'y' : 'x']
    const direction = sample('windDirection')
    const speed = sample('windSpeed')
    const time = sample('windTime')
    const offset = point.x
      .mul(0.72)
      .add(point.z.mul(0.39))
      .add(plant?.x ?? float(0))
    const wave = time.mul(speed.mul(0.16).add(1.7)).add(offset).sin().sub(offset.sin())
    const amplitude = speed
      .div(speed.add(5))
      .mul(plant?.y ?? float(0.35))
      .mul(height.max(0))
    const bend = wave.mul(amplitude).mul(0.62)
    return point.add(vec4(direction.cos().mul(bend), 0, direction.sin().mul(bend), 0))
  }
  return { world: displace(position, false), priorPoint: displace(previous, true).xyz }
}
