import { cross3D, dot3D, normalize3D } from '@automataframework/core'
import type { GraphicsBackend3D, Targets3D, Batch3D } from '../../src/features/backend/backend.ts'
import { transform3D } from '../../src/scene.ts'

// SwiftShader reports four subpixel bits. Snap vertices before testing pixel centres.
const snap = (value: number) => Math.round(value * 16) / 16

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

function ellipses({ width, height, colour, owner, depth }: Targets3D, { geometry: { vertices }, uniforms }: Batch3D) {
  for (let start = 0; start < vertices.length; start += 16) {
    const vector = (offset: number) => ({
      x: vertices[start + offset]!,
      y: vertices[start + offset + 1]!,
      z: vertices[start + offset + 2]!,
    })
    const centre = transform3D(uniforms, vector(0))
    const distance = centre.z / centre.w
    const opacity = vertices[start + 15]!
    if (centre.w <= 0 || distance < 0 || distance >= 1 || opacity < 0.5) continue
    const horizontal = centre.x / centre.w,
      vertical = centre.y / centre.w
    const x = ((1 + horizontal) * width) / 2,
      y = ((1 - vertical) * height) / 2
    const axes = [3, 6, 9].map((offset) => {
      const axis = transform3D(uniforms, vector(offset), 0)
      return {
        x: ((axis.x - horizontal * axis.w) * width) / (2 * centre.w),
        y: ((vertical * axis.w - axis.y) * height) / (2 * centre.w),
      }
    })
    const xx = axes.reduce((sum, axis) => sum + axis.x ** 2, 0)
    const yy = axes.reduce((sum, axis) => sum + axis.y ** 2, 0)
    const xy = axes.reduce((sum, axis) => sum + axis.x * axis.y, 0)
    const determinant = xx * yy - xy * xy
    if (determinant <= 0) continue
    const shortest = vector(3)
    const axis = dot3D(shortest, shortest) ? shortest : cross3D(vector(6), vector(9))
    const direction = normalize3D(transform3D(uniforms.subarray(16), axis, 0))
    const sign = axes[1]!.x * axes[2]!.y > axes[1]!.y * axes[2]!.x ? -1 : 1
    const light = { x: uniforms[36]!, y: uniforms[37]!, z: uniforms[38]! }
    const lit = uniforms[39]! + (1 - uniforms[39]!) * Math.max(0, sign * dot3D(direction, light))
    const across = 1.18 * Math.sqrt(xx),
      down = 1.18 * Math.sqrt(yy)
    for (let row = Math.max(0, Math.floor(y - down)); row < Math.min(height, y + down); row++)
      for (let column = Math.max(0, Math.floor(x - across)); column < Math.min(width, x + across); column++) {
        const index = row * width + column
        if (distance >= depth[index]!) continue
        const dx = column + 0.5 - x,
          dy = row + 0.5 - y
        const radius = (yy * dx * dx + xx * dy * dy - 2 * xy * dx * dy) / determinant
        if (opacity * Math.exp(-0.5 * radius) < 0.5) continue
        owner[index] = uniforms[35]!
        depth[index] = distance
        for (let channel = 0; channel < 3; channel++)
          colour[index * 4 + channel] = Math.round(255 * uniforms[32 + channel]! * vertices[start + 12 + channel]!)
        colour[index * 4 + 3] = Math.round(255 * lit)
      }
  }
}

function rasterize({ width, height, owner, colour, depth }: Targets3D, { geometry, uniforms }: Batch3D) {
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
        const head = 1 - middle - last
        if (Math.min(head, middle, last) < -1e-9) continue
        const index = row * width + column
        const distance = head * first.depth + middle * second.depth + last * third.depth
        if (distance < 0 || distance >= depth[index]!) continue
        const component = (axis: 'x' | 'y' | 'z') =>
          head * first.weight * first.normal[axis] +
          middle * second.weight * second.normal[axis] +
          last * third.weight * third.normal[axis]
        const normal = normalize3D({ x: component('x'), y: component('y'), z: component('z') })
        const lit = ambient + (1 - ambient) * Math.max(0, dot3D(normal, light))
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

export function referenceBackend3D(): GraphicsBackend3D {
  let targets: Targets3D
  let frame: Uint8Array
  return {
    name: 'webgpu',
    resize(width, height) {
      const length = width * height
      targets = {
        width,
        height,
        depth: new Float32Array(length),
        owner: new Uint16Array(length),
        colour: new Uint8Array(length * 4),
      }
    },
    createGeometry: (geometry) => geometry,
    createTexture: (source) => source,
    createProgram: (source) => source,
    drawSurfaces({ background, draws }) {
      targets.depth.fill(1)
      targets.owner.fill(0)
      const clear = background.map((channel) => Math.round(channel * 255))
      for (let start = 0; start < targets.colour.length; start += 4) targets.colour.set(clear, start)
      for (const batch of draws) {
        if (batch.geometry.program?.pass === 'splat') ellipses(targets, batch)
        else rasterize(targets, batch)
      }
    },
    drawLook() {
      const { colour } = targets
      frame = colour.map((channel, index) =>
        index % 4 === 3 ? 255 : Math.floor((channel * colour[index - (index % 4) + 3]! + 127) / 255),
      )
    },
    async readTargets() {
      return structuredClone(targets)
    },
    async readFrame() {
      return frame.slice()
    },
    writeTargets(source) {
      targets = structuredClone(source)
    },
    release() {},
  }
}
