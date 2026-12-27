import { Fn, If, Loop, float, int, step, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'
type Scalar = Node<'float'>
type Point = Node<'vec2'>

export function cone(beam: Node<'vec4'>, offset: Point, distance: Scalar) {
  const cosine = beam.xy.dot(offset.div(distance.max(0.0001)))
  const fade = step(beam.z, cosine).toVar()
  If(beam.w.greaterThan(0), () => {
    const t = cosine.sub(beam.z).mul(beam.w).clamp(0, 1).toVar()
    fade.assign(t.mul(t).mul(t.mul(-2).add(3)))
  })
  return distance.lessThan(0.5).select(float(1), fade)
}

export function penumbra(
  offset: Point,
  distance: Scalar,
  diameter: Scalar,
  filter: Point,
  blocker: (sample: Point) => Scalar,
) {
  return Fn(() => {
    const { x: count, y: maximum } = filter
    const side = vec2(offset.y.negate(), offset.x).div(distance.max(0.0001)).toVar()
    function sample(width: Scalar, visit: (edge: Scalar, blocked: Node<'bool'>) => void) {
      Loop(int(count), ({ i }) => {
        const share = float(i).sub(count.sub(1).mul(0.5)).div(count.sub(1).max(1))
        const at = offset.add(side.mul(share.mul(width))).toVar()
        const edge = blocker(at).toVar()
        visit(edge, edge.lessThan(at.length().sub(0.5)))
      })
    }
    const sum = float(0).toVar(),
      hits = float(0).toVar()
    sample(diameter.min(maximum), (edge, blocked) => {
      If(blocked, () => {
        sum.addAssign(edge)
        hits.addAssign(1)
      })
    })
    const mean = sum.div(hits.max(1)).toVar()
    const visible = float(1).toVar()
    If(hits.greaterThan(0).and(mean.lessThan(distance.sub(0.5))), () => {
      const depth = mean.max(1)
      const width = diameter.mul(distance.sub(depth)).div(depth).clamp(1, maximum).toVar()
      const shade = float(0).toVar()
      sample(width, (_, blocked) => shade.addAssign(float(blocked)))
      visible.assign(shade.div(count).oneMinus())
    })
    return visible
  })()
}
