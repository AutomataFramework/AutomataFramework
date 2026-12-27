import { clip, type Edge } from '../../src/light/shaders/projection.ts'
import { unpackDepth, type RenderOwner, type ShaderSource } from '@automataframework/core/render'
import { float, int, ivec2, screenCoordinate, textureLoad, vec4 } from 'three/tsl'
import { BufferGeometry, Float32BufferAttribute, Mesh, PerspectiveCamera, type TextureNode } from 'three/webgpu'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'

const width = 256
const radius = 128

function piece(edge: Edge, face: number) {
  const bounds = clip(edge, face, width)
  if (!bounds) return
  const { low, high, start, end } = bounds
  // Fit each perspective view into one quarter of the middle row, retaining camera depth.
  const vertex = (column: number, depth: number, up: number) => [
    ((face + column / width) / 2 - 1) * depth,
    (up * depth) / 3,
    -depth,
  ]
  const a = (up: number) => vertex(low, start, up)
  const b = (up: number) => vertex(high, end, up)
  return [...a(-1), ...b(-1), ...a(1), ...a(1), ...b(-1), ...b(1)]
}

const wallShader: ShaderSource = {
  name: 'radial wall',
  features: [],
  parameters: [],
  inputs: [],
  build: () => ({ colour: vec4(0) }),
}

const lookup: ShaderSource = {
  name: 'radial depth proof',
  features: [],
  parameters: [],
  inputs: [{ name: 'strip', type: 'depth' }],
  build({ input }) {
    const offset = screenCoordinate.xy.floor().sub(32)
    const { x, y } = offset
    const horizontal = x.abs().greaterThanEqual(y.abs())
    const face = horizontal.select(x.lessThan(0).select(float(2), float(0)), y.lessThan(0).select(float(3), float(1)))
    const distance = x.abs().max(y.abs())
    const place = horizontal.select(y, x).div(distance.max(1))
    // A negative diagonal can round below -1 on Metal and select the preceding face.
    const column = place
      .add(1)
      .mul(width / 2)
      .floor()
      .clamp(0, width - 1)
    const at = ivec2(int(face.mul(width).add(column)), 1)
    const depth = textureLoad(input('strip') as TextureNode, at).r
    const blocker = float(radius).div(float(radius).sub(depth.mul(radius - 1)))
    const shadow = distance.greaterThan(blocker.add(0.5))
    return { colour: vec4(face.div(255), column.div(255), float(shadow), 1) }
  },
}

async function render(owner: RenderOwner, edges: Edge[]) {
  const positions: number[] = []
  for (const edge of edges) for (let face = 0; face < 4; face++) positions.push(...(piece(edge, face) ?? []))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const { material } = owner.programs.program(wallShader)
  const mesh = new Mesh(geometry, material)
  const strip = owner.texture('strip', {
    width: width * 4,
    height: 3,
    format: 'depth24plus',
    filter: 'nearest',
    use: ['read', 'target'],
  })
  const { renderer } = owner
  const previous = renderer.getRenderTarget()
  try {
    renderer.setRenderTarget(owner.target([], strip))
    renderer.render(mesh, new PerspectiveCamera(90, 1, 1, radius))
    renderer.setRenderTarget(previous)
    const depths = unpackDepth(await owner.read(strip))
    const pixels = await drawScreen(owner, lookup, { width: 64, height: 64 }, { inputs: { strip } })
    return { depths: Array.from(depths), pixels: Array.from(pixels) }
  } finally {
    renderer.setRenderTarget(previous)
    strip.destroy()
    geometry.dispose()
  }
}

export function proof(api: Api) {
  return withOwner(api, async (owner) => {
    const edges: Edge[] = []
    for (const x of [-1, 1])
      for (const y of [-1, 1]) edges.push([8 * x, 32 * y, 32 * x, 8 * y], [10 * x, 40 * y, 40 * x, 10 * y])
    const seams = await render(owner, edges)
    const wall = await render(owner, [[12, -48, 12, 48]])
    return { api: owner.gpu.api, seams, wall: wall.depths }
  })
}
