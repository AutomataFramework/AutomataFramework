import { dot3D, normalize3D } from '@automataframework/core'
import type { GraphicsBackend3D, Targets3D, Batch3D } from '../../src/features/backend/backend.ts'
import { transform3D } from '../../src/scene.ts'

// SwiftShader reports four subpixel bits. Snap vertices before testing pixel centres.
const snap = (value: number) => Math.round(value * 16) / 16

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
        for (let channel = 0; channel < 3; channel++)
          colour[index * 4 + channel] = Math.round(uniforms[32 + channel]! * 255)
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
      for (const batch of draws) rasterize(targets, batch)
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
