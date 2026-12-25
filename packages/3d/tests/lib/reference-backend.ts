import { retroLit } from './reference-lights.ts'
import { referenceLook } from './reference-looks.ts'
import { clamp, cross3D, dot3D, normalize3D } from '@automataframework/core'
import {
  batchStore3D,
  type Targets3D,
  type Batch3D,
  type SurfaceFrame3D,
  type FadedFrame3D,
} from '../../src/geometry/batches.ts'
import { drawing3D as prepare } from '../../src/draw/draw.ts'
export function drawing3D(renderer: Parameters<typeof prepare>[0], backend: ReturnType<typeof referenceBackend3D>) {
  const frame = prepare(renderer, backend)
  return {
    ...frame,
    render(...args: Parameters<typeof frame.list>) {
      const { solid, faded } = frame.list(...args)
      backend.drawSurfaces(solid)
      return faded
    },
  }
}
import { transform3D } from '../../src/scene.ts'

type Snap = (value: number) => number

function wrap(index: number, size: number, mode?: number) {
  if (mode === 33071) return Math.max(0, Math.min(size - 1, index))
  const tile = Math.floor(index / size)
  const offset = index - tile * size
  return mode === 33648 && tile % 2 ? size - 1 - offset : offset
}
function sample(texture: Batch3D['geometry']['texture'], u: number, v: number, channel: number) {
  if (!texture) return 255
  const { width, height, bytes, wrapS, wrapT } = texture
  const x = u * width - 0.5,
    y = v * height - 0.5
  const left = Math.floor(x),
    top = Math.floor(y)
  function row(index: number) {
    const start = wrap(index, height, wrapT) * width
    const at = (column: number) => bytes[4 * (start + wrap(column, width, wrapS)) + channel]!
    return at(left) * (1 - x + left) + at(left + 1) * (x - left)
  }
  return row(top) * (1 - y + top) + row(top + 1) * (y - top)
}

function deform({ geometry, joints, uniforms }: Batch3D): Batch3D {
  const skin = geometry.skin!
  const indices = new Uint32Array(skin.buffer)
  const vertices = geometry.vertices.slice()
  const splat = geometry.program?.pass === 'splat'
  const stride = splat ? 16 : 11
  for (let start = 0; start < vertices.length; start += stride) {
    const base = (start / stride) * 8
    const matrix = new Float32Array(16)
    for (let channel = 0; channel < 4; channel++) {
      const offset = indices[base + channel]! * 12
      for (let row = 0; row < 3; row++)
        for (let column = 0; column < 4; column++) {
          const index = column * 4 + row
          matrix[index] = matrix[index]! + skin[base + 4 + channel]! * joints![offset + row * 4 + column]!
        }
    }
    const transform = (offset: number) =>
      transform3D(
        matrix,
        { x: vertices[start + offset]!, y: vertices[start + offset + 1]!, z: vertices[start + offset + 2]! },
        offset === 0 ? 1 : 0,
      )
    const centre = transform(0)
    vertices.set([centre.x, centre.y, centre.z], start)
    const axes = splat ? [3, 6, 9].map(transform) : [normalize3D(transform(3))]
    let shortest = 0
    for (const [index, axis] of axes.entries())
      if (dot3D(axis, axis) < dot3D(axes[shortest]!, axes[shortest]!)) shortest = index
    for (let index = 0; index < axes.length; index++) {
      const { x, y, z } = axes[(index + shortest) % axes.length]!
      vertices.set([x, y, z], start + 3 + index * 3)
    }
  }
  return { geometry: { ...geometry, vertices }, uniforms }
}
function ellipses(
  { width, height, colour, owner, depth }: Targets3D,
  { geometry: { vertices }, uniforms }: Batch3D,
  snap: Snap,
) {
  for (let start = 0; start < vertices.length; start += 16) {
    const vector = (offset: number) => ({
      x: vertices[start + offset]!,
      y: vertices[start + offset + 1]!,
      z: vertices[start + offset + 2]!,
    })
    const centre = transform3D(uniforms, vector(0))
    const distance = centre.z / centre.w
    const opacity = vertices[start + 15]!
    if (centre.w <= 0.12 || distance < 0 || distance >= 1 || opacity < 0.5) continue
    const horizontal = centre.x / centre.w,
      vertical = centre.y / centre.w
    if (Math.abs(horizontal) > 1.35 || Math.abs(vertical) > 1.35) continue
    const x = ((1 + horizontal) * width) / 2,
      y = ((1 - vertical) * height) / 2
    const axes = [3, 6, 9].map((offset) => {
      const axis = transform3D(uniforms, vector(offset), 0)
      return {
        x: ((axis.x - horizontal * axis.w) * width) / (2 * centre.w),
        y: ((vertical * axis.w - axis.y) * height) / (2 * centre.w),
      }
    })
    const rawX = axes.reduce((sum, axis) => sum + axis.x ** 2, 0)
    const rawY = axes.reduce((sum, axis) => sum + axis.y ** 2, 0)
    const rawCross = axes.reduce((sum, axis) => sum + axis.x * axis.y, 0)
    const a = (4 * rawX) / width ** 2,
      b = (4 * rawY) / height ** 2,
      c = (4 * rawCross) / (width * height)
    const largest = (a + b + Math.sqrt((a - b) ** 2 + 4 * c * c)) / 2
    const extent = 1.18
    const cap = 0.35 / extent
    const floor = Math.min(cap, 1.5 / Math.min(width, height))
    const gain = clamp((cap ** 2 - floor ** 2) / Math.max(largest, 1e-20))
    function variance(raw: number, size: number) {
      const minimum = Math.min(0.75, (cap * size) / 2) ** 2
      return Math.max(raw * gain, minimum)
    }
    const xx = variance(rawX, width)
    const yy = variance(rawY, height)
    const xy = rawCross * gain
    const determinant = xx * yy - xy * xy
    if (determinant <= 0) continue
    const shortest = vector(3)
    const axis = dot3D(shortest, shortest) ? shortest : cross3D(vector(6), vector(9))
    const direction = normalize3D(transform3D(uniforms.subarray(16), axis, 0))
    const sign = axes[1]!.x * axes[2]!.y > axes[1]!.y * axes[2]!.x ? -1 : 1
    const light = { x: uniforms[36]!, y: uniforms[37]!, z: uniforms[38]! }
    const lit = retroLit(uniforms[39]!, uniforms[28]!, sign * dot3D(direction, light), uniforms[29]!)
    // Interpolate local coordinates over the two triangles after subpixel snapping.
    const horizontalRadius = extent * Math.sqrt(xx)
    const shear = (extent * xy) / Math.sqrt(xx)
    const verticalRadius = extent * Math.sqrt(determinant / xx)
    const left = snap(x - horizontalRadius),
      right = snap(x + horizontalRadius)
    const lowLeft = snap(y - shear + verticalRadius),
      lowRight = snap(y + shear + verticalRadius)
    const highLeft = snap(y - shear - verticalRadius),
      highRight = snap(y + shear - verticalRadius)
    const down = extent * Math.sqrt(yy)
    for (let row = Math.max(0, Math.floor(y - down)); row < Math.min(height, y + down); row++)
      for (let column = Math.max(0, Math.floor(left)); column < Math.min(width, right); column++) {
        const index = row * width + column
        if (distance >= depth[index]!) continue
        const u = (column + 0.5 - left) / (right - left)
        const diagonal = highLeft + u * (lowRight - highLeft)
        const delta = row + 0.5 - diagonal
        const span = delta > 0 ? lowLeft - highLeft : lowRight - highRight
        if (!span || left === right) continue
        const v = 1 - u - delta / span
        const radius = extent ** 2 * ((2 * u - 1) ** 2 + (2 * v - 1) ** 2)
        if (opacity * Math.exp(-0.5 * radius) < 0.5) continue
        owner[index] = uniforms[35]!
        depth[index] = distance
        for (let channel = 0; channel < 3; channel++)
          colour[index * 4 + channel] = Math.round(255 * uniforms[32 + channel]! * vertices[start + 12 + channel]!)
        colour[index * 4 + 3] = Math.round(255 * lit)
      }
  }
}

function rasterize({ width, height, owner, colour, depth }: Targets3D, { geometry, uniforms }: Batch3D, snap: Snap) {
  const vertices = geometry.vertices
  const normalMatrix = uniforms.subarray(16, 32)
  const light = { x: uniforms[36]!, y: uniforms[37]!, z: uniforms[38]! }
  const ambient = uniforms[39]!
  function vector(index: number) {
    return { x: vertices[index]!, y: vertices[index + 1]!, z: vertices[index + 2]! }
  }
  function vertex(index: number) {
    const point = transform3D(uniforms, vector(index))
    return {
      x: snap(((1 + point.x / point.w) * width) / 2),
      y: snap(((1 - point.y / point.w) * height) / 2),
      depth: point.z / point.w,
      weight: 1 / point.w,
      normal: transform3D(normalMatrix, vector(index + 3), 0),
    }
  }
  for (let start = 0; start < vertices.length; start += 33) {
    const first = vertex(start),
      second = vertex(start + 11),
      third = vertex(start + 22)
    const across = second.x - first.x,
      down = second.y - first.y
    const right = third.x - first.x,
      bottom = third.y - first.y
    const area = across * bottom - down * right
    if (!area) continue
    const left = Math.max(0, Math.floor(Math.min(first.x, second.x, third.x)))
    const top = Math.max(0, Math.floor(Math.min(first.y, second.y, third.y)))
    const end = Math.min(width, Math.ceil(Math.max(first.x, second.x, third.x)))
    const limit = Math.min(height, Math.ceil(Math.max(first.y, second.y, third.y)))
    for (let row = top; row < limit; row++) {
      for (let column = left; column < end; column++) {
        const x = column + 0.5 - first.x,
          y = row + 0.5 - first.y
        const middle = (x * bottom - y * right) / area
        const last = (across * y - down * x) / area
        const head = ((across - x) * (bottom - y) - (down - y) * (right - x)) / area
        if (Math.min(head, middle, last) < -1e-9) continue
        // The top-left rule assigns a shared edge to exactly one triangle.
        const excluded = (dx: number, dy: number) => (dy === 0 ? dx * area < 0 : dy * area > 0)
        if (
          (head === 0 && excluded(right - across, bottom - down)) ||
          (middle === 0 && excluded(-right, -bottom)) ||
          (last === 0 && excluded(across, down))
        )
          continue
        const index = row * width + column
        const distance = head * first.depth + middle * second.depth + last * third.depth
        if (distance < 0 || distance >= depth[index]!) continue
        const component = (axis: 'x' | 'y' | 'z') =>
          head * first.weight * first.normal[axis] +
          middle * second.weight * second.normal[axis] +
          last * third.weight * third.normal[axis]
        const normal = normalize3D({ x: component('x'), y: component('y'), z: component('z') })
        const lit = retroLit(ambient, uniforms[28]!, dot3D(normal, light), uniforms[29]!)
        depth[index] = distance
        owner[index] = uniforms[35]!
        const weight = head * first.weight + middle * second.weight + last * third.weight
        const interpolate = (offset: number) =>
          (head * first.weight * vertices[start + offset]! +
            middle * second.weight * vertices[start + 11 + offset]! +
            last * third.weight * vertices[start + 22 + offset]!) /
          weight
        for (let channel = 0; channel < 3; channel++)
          colour[index * 4 + channel] = Math.round(
            uniforms[32 + channel]! *
              interpolate(8 + channel) *
              sample(geometry.texture, interpolate(6), interpolate(7), channel),
          )
        colour[index * 4 + 3] = Math.round(lit * 255)
      }
    }
  }
}

export function referenceBackend3D() {
  return rasterBackend3D(false)
}

// SwiftShader snaps triangle corners to sixteenths of a pixel. D3D uses eight fractional bits.
export function rasterBackend3D(hardware: boolean) {
  const steps = hardware ? 256 : 16
  const snap: Snap = (value) => Math.round(value * steps) / steps
  let targets: Targets3D
  let frame: Uint8Array
  return {
    ...batchStore3D(),
    name: 'webgpu',
    resize(width: number, height: number) {
      const length = width * height
      targets = {
        width,
        height,
        depth: new Float32Array(length),
        owner: new Uint16Array(length),
        colour: new Uint8Array(length * 4),
      }
    },
    drawSurfaces({ background, draws }: SurfaceFrame3D) {
      targets.depth.fill(1)
      targets.owner.fill(0)
      const clear = background.map((channel) => Math.round(channel * 255))
      for (let start = 0; start < targets.colour.length; start += 4) targets.colour.set(clear, start)
      for (const draw of draws) {
        const batch = draw.joints ? deform(draw) : draw
        if (batch.geometry.program?.pass === 'splat') ellipses(targets, batch, snap)
        else rasterize(targets, batch, snap)
      }
    },
    drawFaded(objects: FadedFrame3D) {
      for (const { draws, weight } of objects) {
        const scratch = structuredClone(targets)
        for (const draw of draws) {
          const batch = draw.joints ? deform(draw) : draw
          if (batch.geometry.program?.pass === 'splat') ellipses(scratch, batch, snap)
          else rasterize(scratch, batch, snap)
        }
        targets.colour.forEach((value, index) => {
          targets.colour[index] = Math.round(value * (1 - weight) + scratch.colour[index]! * weight)
        })
      }
    },
    drawLook(
      _program: unknown,
      { near, far, values }: { near: number; far: number; values?: Float32Array | undefined },
    ) {
      frame = referenceLook(targets, !values, near, far)
    },
    async readTargets() {
      return structuredClone(targets)
    },
    async readFrame() {
      return frame.slice()
    },
    writeTargets(source: Targets3D) {
      targets = structuredClone(source)
    },
    release() {},
  }
}
