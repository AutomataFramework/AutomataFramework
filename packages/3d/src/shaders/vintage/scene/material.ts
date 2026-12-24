import { Fn, If, Loop, dot, float, ivec2, length, mix, smoothstep, uint, uvec2, vec2, vec3 } from 'three/tsl'
import { peak } from '../light/light.ts'
import { wedge } from '../../shared/footprint.ts'
import type { Pair, Scalar, Triple, Row } from '../light/inputs.ts'

export const bandLimit = (footprint: Scalar, period: Scalar | number) =>
  smoothstep(0, 1, float(1.6).sub(footprint.mul(3.2).div(period)))
const stripeIntegral = (x: Scalar, width: Scalar) => x.floor().mul(width).add(x.fract().min(width))
export const stripePeriodic = Fn(([x, period, footprint]: [Scalar, Scalar, Scalar]) => {
  const width = float(0.012).div(period)
  const span = footprint.div(period).max(0.0001).toVar()
  const end = x.add(width.add(span).mul(0.5))
  return stripeIntegral(end, width)
    .sub(stripeIntegral(end.sub(span), width))
    .div(span)
})

export const hashCell = Fn(([cell]: [Pair]) => {
  const point = uvec2(ivec2(cell)).toVar()
  const bits = point.x
    .mul(uint(1597334677))
    .add(point.y.mul(uint(3812015801)))
    .toVar()
  const hash = bits
    .bitXor(bits.shiftRight(uint(16)))
    .mul(uint(2246822519))
    .toVar()
  return float(hash.bitXor(hash.shiftRight(uint(13))).bitAnd(uint(65535))).div(65535)
})
export const noiseAt = Fn(([point]: [Pair]) => {
  const cell = point.floor().toVar()
  const blend = smoothstep(vec2(0), vec2(1), point.fract()).toVar()
  const row = (y: number) => mix(hashCell(cell.add(vec2(0, y))), hashCell(cell.add(vec2(1, y))), blend.x)
  return mix(row(0), row(1), blend.y)
})

const stripes = (cell: Pair, size: Pair, footprint: Scalar) =>
  stripePeriodic(cell.x, size.x, footprint).max(stripePeriodic(cell.y, size.y, footprint))
export const pattern = Fn(([id, uv, footprint]: [Scalar, Pair, Scalar]) => {
  const value = float(1).toVar()
  If(id.equal(10).or(id.equal(13)), () => {
    const period = id.equal(13).select(0.36, 1.4)
    value.subAssign(stripes(uv.div(period), vec2(period), footprint).mul(0.28).mul(bandLimit(footprint, period)))
  })
    .ElseIf(id.equal(15), () => {
      value.addAssign(uv.y.mul(62.83185).cos().mul(0.11).mul(bandLimit(footprint, 0.1)))
    })
    .ElseIf(id.equal(16).or(id.equal(17)), () => {
      value.addAssign(uv.x.mul(180).sin().mul(0.09).mul(uv.y.mul(180).sin()).mul(bandLimit(footprint, 0.034)))
    })
    .ElseIf(id.equal(11).or(id.equal(12)), () => {
      value.addAssign(noiseAt(uv.mul(11)).sub(0.5).mul(0.22).mul(bandLimit(footprint, 0.09)))
    })
  return value
})

const cobbles = Fn(([point, base, footprint]: [Pair, Triple, Scalar]) => {
  const nearest = float(4).toVar(),
    second = float(4).toVar(),
    third = float(4).toVar(),
    stone = float(0).toVar()
  Loop(9, ({ i }) => {
    const cell = point
      .floor()
      .add(vec2(i.mod(3), i.div(3)).sub(1))
      .toVar()
    const seed = hashCell(cell).toVar()
    const centre = cell.add(0.22).add(vec2(seed, seed.mul(31).fract()).mul(0.56))
    const gap = length(point.sub(centre)).toVar()
    If(gap.lessThan(nearest), () => {
      third.assign(second)
      second.assign(nearest)
      nearest.assign(gap)
      stone.assign(seed)
    })
      .ElseIf(gap.lessThan(second), () => {
        third.assign(second)
        second.assign(gap)
      })
      .Else(() => {
        third.assign(third.min(gap))
      })
  })
  const corner = third.sub(second).mul(3).oneMinus().max(0)
  const edge = second.sub(nearest).sub(corner.mul(corner).mul(0.1))
  const crown = smoothstep(0.012, footprint.mul(1.5).min(0.07).add(0.135), edge)
  return mix(vec3(0.2, 0.205, 0.2), base.mul(stone.mul(0.27).add(0.96).sub(nearest.mul(0.32))), crown)
})

const panel = Fn(([local, base, light, finish]: [Pair, Triple, Triple, Row]) => {
  const core = smoothstep(0, 1.6, dot(local, local)).oneMinus()
  const lit = base
    .mul(light.mul(finish.y).add(finish.z))
    .mul(mix(vec3(1), vec3(1, 1.12, 1.18), core))
    .toVar()
  return lit.div(peak(lit).max(1)).mul(mix(0.89, 1, core))
})

const weathered = Fn(([uv, pigment, info, finish, footprint, dx, dy]: [Pair, Triple, Row, Row, Scalar, Pair, Pair]) => {
  const id = info.x,
    wear = info.y
  const grime = noiseAt(uv.mul(1.65))
    .mul(0.65)
    .add(noiseAt(uv.mul(6)).mul(0.35))
    .toVar()
  const grain = noiseAt(uv.mul(62))
    .sub(0.5)
    .mul(bandLimit(footprint, 1 / 62))
    .toVar()
  const base = pigment.mul(pattern(id, uv, footprint)).toVar()
  If(id.equal(2), () => {
    const point = uv.add(vec2(grime, grain).mul(0.012)).div(vec2(0.265, 0.215))
    base.assign(cobbles(point, base, footprint))
  })
  const brick = id.equal(0),
    wood = id.equal(3)
  const size = brick.select(vec2(0.44, 0.14), wood.select(vec2(0.18, 1.9), vec2(0.65, 0.34))).toVar()
  const cell = uv
    .add(vec2(grime.mul(0.014), grain.mul(0.004)))
    .div(size)
    .toVar()
  cell.x.addAssign(cell.y.floor().mul(0.5).fract().mul(0.5))
  const relief = grain.mul(0.25).toVar()
  If(brick.or(wood).or(id.equal(7)).or(id.equal(8)), () => {
    const border = vec2(0.5).sub(cell.fract().sub(0.5).abs()).mul(size)
    const detail = bandLimit(footprint, size.x.min(size.y))
    const joint = stripes(cell, size, footprint).mul(detail)
    base.mulAssign(hashCell(cell.floor()).sub(0.5).mul(0.26).mul(detail).add(1))
    relief.addAssign(detail.mul(0.55).mul(smoothstep(0, 0.023, border.x.min(border.y)).sub(0.82)))
    base.assign(mix(base, brick.select(vec3(0.64, 0.56, 0.45), base.mul(0.62)), joint.mul(0.76)))
  })
  If(wood, () => {
    const fibre = noiseAt(vec2(uv.x.mul(73).add(grime.mul(4)), uv.y.mul(3)))
    base.mulAssign(
      bandLimit(footprint, 1 / 73)
        .mul(0.42)
        .mul(fibre.sub(0.5))
        .add(0.96),
    )
  })
  const dirt = wear.mul(float(0.52).sub(grime)).mul(0.47)
  const worn = base.mul(grain.mul(0.16).add(1).add(relief.mul(finish.y)).sub(dirt)).sub(vec3(0.03, 0.01, 0).mul(wear))
  const shine = finish.x
    .oneMinus()
    .mul(smoothstep(0.6, 1, grime))
    .mul(0.16)
    .toVar()
  If(id.equal(4).or(id.equal(7)).or(id.equal(14)).or(id.equal(18)).or(id.equal(19)), () => {
    const grazing = wedge(dx, dy)
      .abs()
      .mul(2)
      .div(dot(dx, dx).add(dot(dy, dy)).max(1e-10))
      .oneMinus()
    shine.addAssign(
      finish.x.oneMinus().mul(
        grazing
          .mul(0.26)
          .add(0.04)
          .add(noiseAt(uv.mul(vec2(4, 24))).mul(0.065)),
      ),
    )
  })
  return worn.add(shine)
})

export const surface = Fn(
  ([uv, pigment, info, finish, light, region, footprint, dx, dy]: [
    Pair,
    Triple,
    Row,
    Row,
    Triple,
    Row,
    Scalar,
    Pair,
    Pair,
  ]) => {
    const result = pigment.mul(light).toVar()
    If(finish.z.greaterThan(0), () => {
      result.assign(panel(uv.sub(region.xy).mul(region.zw), pigment, light, finish))
    }).ElseIf(finish.w.lessThanEqual(0), () => {
      result.assign(weathered(uv, pigment, info, finish, footprint, dx, dy).mul(light))
    })
    return result
  },
)
