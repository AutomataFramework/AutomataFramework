import { environmentHeader } from './layout.ts'
import { wedge } from '../../shared/footprint.ts'
import { Break, Fn, If, Loop, element, float, int, ivec2, mix, vec2, bool } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Pair, Records, Row, Scalar, Triple } from './inputs.ts'

export const sheltered = (record: Records, enabled: Scalar, world: Triple) =>
  Fn(() => {
    const inside = bool(false).toVar()
    If(enabled.notEqual(0), () => {
      const header = record(int(environmentHeader.index)).toVar()
      Loop(int(header.z), ({ i }) => {
        const index = int(header.y).add(i.mul(2))
        const box = record(index).toVar()
        const across = world.x.greaterThanEqual(box.x).and(world.x.lessThanEqual(box.z))
        const along = world.z.greaterThanEqual(box.y).and(world.z.lessThanEqual(box.w))
        If(across.and(along), () => {
          If(world.y.lessThan(record(index.add(1)).x), () => {
            inside.assign(true)
            Break()
          })
        })
      })
    })
    return inside
  })()

const hitsDoor = Fn(([origin, ray, low, high]: [Triple, Triple, Triple, Triple]) => {
  const near = float(0.0001).toVar(),
    far = float(0.9999).toVar()
  const clip = (axis: 'x' | 'y' | 'z') => {
    const start = origin[axis],
      slope = ray[axis]
    If(slope.abs().lessThan(0.000001), () => {
      If(start.lessThan(low[axis]).or(start.greaterThan(high[axis])), () => {
        far.assign(-1)
      })
    }).Else(() => {
      const a = low[axis].sub(start).div(slope),
        b = high[axis].sub(start).div(slope)
      near.assign(near.max(a.min(b)))
      far.assign(far.min(a.max(b)))
    })
  }
  clip('x')
  If(near.lessThanEqual(far), () => clip('y'))
  If(near.lessThanEqual(far), () => clip('z'))
  return near.lessThanEqual(far)
})

function hitsWall(record: Records, index: Node<'int'>, origin: Triple, ray: Triple) {
  const wall = record(index).toVar()
  const span = wall.zw.sub(wall.xy)
  const determinant = wedge(ray.xz, span).toVar()
  const delta = wall.xy.sub(origin.xz)
  const along = wedge(delta, span).div(determinant).toVar()
  const across = wedge(delta, ray.xz).div(determinant).toVar()
  const elevation = origin.y.add(along.mul(ray.y))
  const inRange = along
    .greaterThan(0.0001)
    .and(along.lessThan(0.9999))
    .and(across.greaterThanEqual(0))
    .and(across.lessThanEqual(1))
  const hit = bool(false).toVar()
  If(determinant.abs().greaterThanEqual(0.000001).and(inRange), () => {
    const heights = record(index.add(1))
    const bottom = mix(heights.x, heights.y, across).sub(0.0001)
    const top = mix(heights.z, heights.w, across).add(0.0001)
    hit.assign(elevation.greaterThanEqual(bottom).and(elevation.lessThanEqual(top)))
  })
  return hit
}

function walls(record: Records, origin: Triple, end: Triple, ray: Triple, header: Row, hit: Node<'bool'>) {
  const grid = record(int(0)).toVar()
  const limit = vec2(grid.w, header.x).sub(1)
  const cell = (point: Pair) => ivec2(point.sub(grid.xy).mul(grid.z).max(vec2(0)).min(limit)).toVar()
  const low = cell(origin.xz.min(end.xz)),
    high = cell(origin.xz.max(end.xz))
  const width = high.x.sub(low.x).add(1).toVar()
  Loop(width.mul(high.y.sub(low.y).add(1)), ({ i }) => {
    const x = low.x.add(i.mod(width)),
      y = low.y.add(i.div(width))
    const entry = record(y.mul(int(grid.w)).add(x).add(2)).toVar()
    Loop(int(entry.y), ({ i: offset }) => {
      const indices = record(int(entry.x).add(offset.div(4)))
      const index = int(element(indices as never, offset.mod(4)) as unknown as Scalar).toVar()
      If(hitsWall(record, index, origin, ray), () => {
        hit.assign(true)
        Break()
      })
    })
    If(hit, () => {
      Break()
    })
  })
}

export const blocked = (record: Records, enabled: Scalar, origin: Triple, end: Triple) =>
  Fn(() => {
    const hit = bool(false).toVar()
    If(enabled.notEqual(0), () => {
      const ray = end.sub(origin).toVar(),
        header = record(int(environmentHeader.index)).toVar()
      Loop(int(header.w), ({ i }) => {
        const index = int(header.y.add(header.z.mul(2))).add(i.mul(2))
        If(hitsDoor(origin, ray, record(index).xyz.toVar(), record(index.add(1)).xyz.toVar()), () => {
          hit.assign(true)
          Break()
        })
      })
      If(hit.not(), () => {
        walls(record, origin, end, ray, header, hit)
      })
    })
    return hit
  })()
