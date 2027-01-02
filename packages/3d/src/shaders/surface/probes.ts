import type { ShaderContext } from '@automataframework/core/render'
import type { TextureNode } from 'three/webgpu'
import { dot, float, int, Loop, normalize, smoothstep, vec3 } from 'three/tsl'
import { recordAt, type Scalar, type Triple } from '../shared/records.ts'

export function globalProbeLight(context: ShaderContext, point: Triple, normal: Triple, sky: Scalar) {
  const read = recordAt(context.input('indirect') as TextureNode)
  const unit = normalize(normal)
  const { x, y, z } = unit
  const basis = [float(0.2820947918), y.mul(0.4886025119), z.mul(0.4886025119), x.mul(0.4886025119)]
  if (context.choice.features.includes('QUADRATIC_PROBES'))
    basis.push(
      x.mul(y).mul(1.0925484306),
      y.mul(z).mul(1.0925484306),
      z.mul(z).mul(3).sub(1).mul(0.3153915653),
      x.mul(z).mul(1.0925484306),
      x.mul(x).sub(y.mul(y)).mul(0.5462742153),
    )
  const sum = vec3(0).toVar()
  const total = float(0).toVar()
  Loop(int(read(int(0)).w), ({ i }) => {
    const start = i.mul(basis.length + 1)
    const delta = read(start).xyz.sub(point).toVar()
    const squared = dot(delta, delta).toVar()
    const weight = float(1).div(squared.max(0.0001)).toVar()
    // Keep rejected weight in the denominator. A lone probe behind a wall
    // must never regain full strength when the remaining weights are tiny.
    const facing = dot(delta, unit).div(squared.max(1e-8).sqrt())
    const visible = squared.lessThan(1e-8).select(1, smoothstep(0, 0.35, facing))
    const probeSky = read(start.add(1)).w
    const match = sky.lessThan(0).select(1, smoothstep(0, 1, sky.sub(probeSky).abs().oneMinus()))
    const light = vec3(0).toVar()
    for (const [index, term] of basis.entries()) light.addAssign(read(start.add(index + 1)).rgb.mul(term))
    sum.addAssign(light.max(0).mul(weight).mul(visible).mul(match))
    total.addAssign(weight)
  })
  return sum.div(total.max(1e-8).mul(Math.PI))
}
