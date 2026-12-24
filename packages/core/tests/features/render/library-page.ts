// The image checks of the renderer spike (docs/superpowers/audits/three-renderer-spike), drawn with the library alone.
// Each check draws a picture and works the same picture out in TypeScript, and gives how many values differ. The shader
// check runs them, so a new version of the library, or a new browser, shows here first.
import {
  BatchedMesh,
  BoxGeometry,
  BufferAttribute,
  Color,
  DataTexture,
  DepthTexture,
  DirectionalLight,
  DoubleSide,
  FloatType,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  NearestFilter,
  NodeMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  QuadMesh,
  RenderTarget,
  Scene,
  UnsignedIntType,
  Vector3,
  WebGPURenderer,
  type Camera,
  type Node,
} from 'three/webgpu'
import {
  Discard,
  Fn,
  attribute,
  cameraProjectionMatrix,
  dot,
  exp,
  float,
  fract,
  int,
  ivec2,
  modelViewMatrix,
  mrt,
  output,
  positionGeometry,
  screenCoordinate,
  screenUV,
  select,
  texture,
  textureLoad,
  uint,
  uniform,
  uniformArray,
  uvec2,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'

type Counts = Record<string, number>
type Colour = readonly [number, number, number]

const width = 320
const height = 180
const pixels = width * height

let renderer: WebGPURenderer

const linear = ([red, green, blue]: Colour) =>
  new Color().setRGB(red / 255, green / 255, blue / 255, LinearSRGBColorSpace)
const flat = (colour: Colour) => new MeshBasicNodeMaterial({ color: linear(colour) })

/** Top row first on both backends. */
async function read(target: RenderTarget, index = 0) {
  const { width: across, height: down } = target
  const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, across, down, index)
  const row = raw.length / down
  if ('isWebGPUBackend' in renderer.backend) return raw
  const flipped = raw.slice()
  for (let line = 0; line < down; line++)
    flipped.set(raw.subarray(line * row, (line + 1) * row), (down - 1 - line) * row)
  return flipped
}

function draw(target: RenderTarget, scene: Scene, camera: Camera) {
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
}

/** Draws one full-screen step into a new 8-bit target. */
async function screen(node: Node, across: number, down: number) {
  const target = new RenderTarget(across, down, { depthBuffer: false })
  const material = new NodeMaterial()
  material.fragmentNode = node
  const quad = new QuadMesh(material)
  renderer.setRenderTarget(target)
  quad.render(renderer)
  renderer.setRenderTarget(null)
  const bytes = await read(target)
  target.dispose()
  material.dispose()
  return bytes
}

const differing = (actual: ArrayLike<number>, expected: ArrayLike<number>, tolerance = 0) => {
  let count = Math.abs(actual.length - expected.length)
  for (let index = 0; index < expected.length; index++)
    if (!(Math.abs(actual[index]! - expected[index]!) <= tolerance)) count++
  return count
}

// Pixel sprites from one atlas, in one instanced draw.
function atlasBytes() {
  const bytes = new Uint8Array(64 * 16 * 4)
  for (let index = 0; index < 1024; index++) {
    const x = (index % 16) - 7.5
    const y = (index >> 6) - 7.5
    const frame = (index % 64) >> 4
    if (x * x + y * y < 56 - frame * 3)
      bytes.set([90 + frame * 50, 220 - frame * 40, (index * 37) % 256, 255], index * 4)
  }
  return bytes
}
async function sprites(): Promise<Counts> {
  const atlas = new DataTexture(atlasBytes(), 64, 16)
  atlas.needsUpdate = true
  const count = 58
  const places = Array.from({ length: count }, (_, index) => ({
    x: (index * 53) % (width - 16),
    y: (index * 29) % (height - 16),
    frame: index % 4,
    flip: index % 3 === 0,
  }))
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  geometry.setAttribute(
    'place',
    new InstancedBufferAttribute(new Float32Array(places.flatMap((p) => [p.x, p.y, p.frame, Number(p.flip)])), 4),
  )
  geometry.instanceCount = count
  const place = attribute<'vec4'>('place', 'vec4')
  const corner = positionGeometry.xy
  const material = new NodeMaterial()
  material.side = DoubleSide
  material.depthTest = false
  const clip = place.xy.add(corner.mul(16)).div(vec2(width, height)).mul(2).sub(1)
  material.vertexNode = vec4(clip.x, clip.y.negate(), 0.5, 1)
  const across = select(place.w.greaterThan(0.5), corner.x.oneMinus(), corner.x).add(place.z).div(4)
  const at = varying(vec2(across, corner.y))
  material.colorNode = Fn(() => {
    const colour = texture(atlas, at).toVar()
    Discard(colour.a.lessThan(0.5))
    return colour
  })()
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  const scene = new Scene().add(mesh)
  const camera = new OrthographicCamera()

  const source = atlas.image.data as Uint8Array
  function expected(scale: number) {
    const picture = new Uint8Array(pixels * scale * scale * 4)
    for (let index = 3; index < picture.length; index += 4) picture[index] = 255
    for (const { x, y, frame, flip } of places)
      for (let row = 0; row < 16 * scale; row++)
        for (let column = 0; column < 16 * scale; column++) {
          const texel = Math.floor(column / scale)
          const from = (Math.floor(row / scale) * 64 + frame * 16 + (flip ? 15 - texel : texel)) * 4
          if (source[from + 3])
            picture.set(source.subarray(from, from + 4), ((y * scale + row) * width * scale + x * scale + column) * 4)
        }
    return picture
  }
  const result: Counts = {}
  for (const scale of [1, 3]) {
    const target = new RenderTarget(width * scale, height * scale)
    draw(target, scene, camera)
    // oxlint-disable-next-line no-await-in-loop -- one readback at a time
    result['bytes at ' + scale + '×'] = differing(await read(target), expected(scale))
    target.dispose()
  }
  geometry.dispose()
  material.dispose()
  atlas.dispose()
  return result
}

// Flat strips behind, in front of and through a turned box, judged by one ray for each pixel.
type Thing = { colour: Colour; size: Vector3; matrix: Matrix4 }
const colours: Record<string, Colour> = {
  blue: [64, 120, 240],
  gold: [240, 190, 60],
  pink: [240, 110, 180],
  green: [70, 190, 90],
}
const placed = (x: number, y: number, z: number, turn = 0) => new Matrix4().makeRotationY(turn).setPosition(x, y, z)
export function layerThings(): Thing[] {
  // Nearest first, so only the depth buffer can put them in order.
  return [
    { colour: colours.gold!, size: new Vector3(5, 0.3, 0.02), matrix: placed(0, -0.6, 1.6) },
    { colour: colours.green!, size: new Vector3(1.5, 1.9, 1.5), matrix: placed(0, 0, 0, 0.32) },
    { colour: colours.pink!, size: new Vector3(5, 0.3, 0.02), matrix: placed(0, 0, 0.1) },
    { colour: colours.blue!, size: new Vector3(5, 0.3, 0.02), matrix: placed(0, 0.6, -1.6) },
  ]
}
export function castRays(things: Thing[], camera: OrthographicCamera | PerspectiveCamera) {
  const owners = new Uint8Array(pixels)
  const inverses = things.map(({ matrix }) => matrix.clone().invert())
  const from = new Vector3()
  const to = new Vector3()
  for (let index = 0; index < pixels; index++) {
    const x = (((index % width) + 0.5) / width) * 2 - 1
    const y = 1 - ((Math.floor(index / width) + 0.5) / height) * 2
    let nearest = Infinity
    for (const [slot, { size }] of things.entries()) {
      from.set(x, y, -1).unproject(camera).applyMatrix4(inverses[slot]!)
      to.set(x, y, 1).unproject(camera).applyMatrix4(inverses[slot]!).sub(from)
      let enter = 0
      let leave = 1
      for (const axis of ['x', 'y', 'z'] as const) {
        const near = (-size[axis] / 2 - from[axis]) / to[axis]
        const far = (size[axis] / 2 - from[axis]) / to[axis]
        enter = Math.max(enter, Math.min(near, far))
        leave = Math.min(leave, Math.max(near, far))
      }
      if (enter <= leave && enter < nearest) {
        nearest = enter
        owners[index] = slot + 1
      }
    }
  }
  return owners
}
/** A pixel beside another thing may round to either, so the comparison leaves it out, as the 3D tests do. */
export function inside(owners: ArrayLike<number>, index: number) {
  const x = index % width
  const y = Math.floor(index / width)
  for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++)
    for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column++)
      if (owners[row * width + column] !== owners[index]) return false
  return true
}
export function cameras() {
  const orthographic = new OrthographicCamera(-3.2, 3.2, 1.8, -1.8, 0.1, 20)
  const perspective = new PerspectiveCamera(36, width / height, 0.1, 20)
  for (const camera of [orthographic, perspective]) {
    camera.position.z = 6
    camera.updateMatrixWorld()
  }
  return { orthographic, perspective }
}
async function layers(batched: boolean): Promise<Counts> {
  const things = layerThings()
  const scene = new Scene()
  if (batched) {
    const material = new MeshBasicNodeMaterial()
    const batch = new BatchedMesh(things.length, things.length * 24, things.length * 36, material)
    batch.frustumCulled = false
    batch.sortObjects = false
    for (const { colour, size, matrix } of things) {
      const instance = batch.addInstance(batch.addGeometry(new BoxGeometry(size.x, size.y, size.z)))
      batch.setMatrixAt(instance, matrix)
      batch.setColorAt(instance, linear(colour))
    }
    scene.add(batch)
  } else
    for (const { colour, size, matrix } of things) {
      const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z), flat(colour))
      mesh.applyMatrix4(matrix)
      scene.add(mesh)
    }
  const result: Counts = {}
  const judges = cameras()
  for (const [name, camera] of Object.entries(cameras())) {
    const owners = castRays(things, judges[name as keyof typeof judges])
    const target = new RenderTarget(width, height)
    draw(target, scene, camera)
    // oxlint-disable-next-line no-await-in-loop -- one readback at a time
    const picture = await read(target)
    let wrong = 0
    for (let index = 0; index < pixels; index++) {
      if (!inside(owners, index)) continue
      const colour = things[owners[index]! - 1]?.colour ?? [0, 0, 0]
      if (colour.some((channel, at) => picture[index * 4 + at] !== channel)) wrong++
    }
    result[name] = wrong
    target.dispose()
  }
  scene.traverse((thing) => {
    if (thing instanceof BatchedMesh) thing.dispose()
    if (!(thing instanceof Mesh)) return
    thing.geometry.dispose()
    thing.material.dispose()
  })
  return result
}

// The robot of the 3D tests as instanced ellipses, with its colour, owner and depth from one pass.
function robot() {
  const centres: number[] = []
  for (let row = -13; row <= 13; row++)
    for (let column = -8; column <= 8; column++) {
      const side = Math.abs(column)
      const legs = row < -5 && side >= 2 && side <= 4
      const body = row >= -5 && row <= 4 && (side <= 4 || (side >= 6 && side <= 7 && row >= -3))
      const head = row >= 6 && side <= 5 && !(row >= 9 && row <= 10 && side === 3) && !(row === 7 && side <= 2)
      if (row <= -11 || legs || body || (row === 5 && side <= 2) || head) centres.push(column * 0.13, row * 0.13, 0)
    }
  return new Float32Array(centres)
}
const scales = [0.085, 0.1, 0.04] as const
const extent = 1.18
const ownerNode = uniform(0).onObjectUpdate(({ object }) => object?.userData.owner ?? 0)
const owned = mrt({ output, owner: vec4(ownerNode.mod(256), ownerNode.div(256).floor(), 0, 255).div(255) })

function splatMaterial(colour: Colour) {
  const material = new NodeMaterial()
  material.side = DoubleSide
  const local = positionGeometry.xy.mul(extent)
  const at = varying(local)
  material.vertexNode = Fn(() => {
    const transform = cameraProjectionMatrix.mul(modelViewMatrix).toVar()
    const [u, v, w] = scales.map((scale, axis) =>
      transform.mul(vec4(axis === 0 ? scale : 0, axis === 1 ? scale : 0, axis === 2 ? scale : 0, 0)).xy.toVar(),
    ) as unknown as [Node<'vec2'>, Node<'vec2'>, Node<'vec2'>]
    const x = vec3(u.x, v.x, w.x).toVar()
    const y = vec3(u.y, v.y, w.y).toVar()
    const length = dot(x, x).sqrt().toVar()
    const shear = dot(x, y).div(length.max(1e-8)).toVar()
    const rest = dot(y, y).sub(shear.mul(shear)).max(0).sqrt()
    const delta = vec4(length.mul(local.x), shear.mul(local.x).add(rest.mul(local.y)), 0, 0)
    return transform.mul(vec4(attribute<'vec3'>('centre', 'vec3'), 1)).add(delta)
  })()
  const [red, green, blue] = colour
  material.colorNode = Fn(() => {
    Discard(exp(dot(at, at).mul(-0.5)).mul(0.9).lessThan(0.5))
    return vec4(red / 255, green / 255, blue / 255, 1)
  })()
  return material
}
function targetWithOwner() {
  const depthTexture = new DepthTexture(width, height, UnsignedIntType)
  const target = new RenderTarget(width, height, { count: 2, depthTexture })
  target.textures[0]!.name = 'output'
  target.textures[1]!.name = 'owner'
  for (const picture of target.textures) picture.minFilter = picture.magFilter = NearestFilter
  return target
}
const unpackOwners = (bytes: ArrayLike<number>) =>
  Uint16Array.from({ length: bytes.length / 4 }, (_, index) => bytes[index * 4]! + 256 * bytes[index * 4 + 1]!)
async function readDepth(target: RenderTarget) {
  const packed = Fn(() => {
    const depth = uint(
      textureLoad(texture(target.depthTexture!), ivec2(screenCoordinate.xy)).r.mul(16777215).round(),
    ).toVar()
    const byte = (shift: number) => float(depth.shiftRight(uint(shift)).bitAnd(uint(255)))
    return vec4(vec3(byte(0), byte(8), byte(16)).div(255), 1)
  })()
  const bytes = await screen(packed, width, height)
  return Float32Array.from(
    { length: pixels },
    (_, index) => (bytes[index * 4]! + 256 * bytes[index * 4 + 1]! + 65536 * bytes[index * 4 + 2]!) / 16777215,
  )
}
const robotColour: Colour = [96, 206, 184]
const crateColour: Colour = [163, 84, 38]
function rasterRobot(centres: Float32Array, figure: Matrix4, crate: Thing, camera: OrthographicCamera) {
  const owner = new Uint16Array(pixels)
  const depth = new Float32Array(pixels).fill(1)
  const rays = castRays([crate], camera)
  const inverse = crate.matrix.clone().invert()
  const point = new Vector3()
  const far = new Vector3()
  for (let index = 0; index < pixels; index++) {
    if (!rays[index]) continue
    const x = (((index % width) + 0.5) / width) * 2 - 1
    const y = 1 - ((Math.floor(index / width) + 0.5) / height) * 2
    point.set(x, y, -1).unproject(camera).applyMatrix4(inverse)
    far.set(x, y, 1).unproject(camera).applyMatrix4(inverse).sub(point)
    let enter = 0
    for (const axis of ['x', 'y', 'z'] as const) {
      const sides = [-1, 1].map((side) => ((side * crate.size[axis]) / 2 - point[axis]) / far[axis])
      enter = Math.max(enter, Math.min(...sides))
    }
    owner[index] = 41
    depth[index] = enter
  }
  const { elements: m } = figure
  const across = width / (camera.right - camera.left)
  const down = height / (camera.top - camera.bottom)
  // The covariance of an ellipse on the screen is the sum over its three axes.
  let xx = 0
  let xy = 0
  let yy = 0
  for (const [axis, scale] of scales.entries()) {
    const x = m[axis * 4]! * scale * across
    const y = -m[axis * 4 + 1]! * scale * down
    xx += x * x
    xy += x * y
    yy += y * y
  }
  const determinant = xx * yy - xy * xy
  for (let start = 0; start < centres.length; start += 3) {
    point.fromArray(centres, start).applyMatrix4(figure).project(camera)
    const z = (point.z + 1) / 2
    const cx = ((point.x + 1) / 2) * width
    const cy = ((1 - point.y) / 2) * height
    const reach = Math.ceil(Math.sqrt(Math.max(xx, yy)) * extent) + 1
    for (let row = Math.max(0, Math.floor(cy) - reach); row < Math.min(height, cy + reach); row++)
      for (let column = Math.max(0, Math.floor(cx) - reach); column < Math.min(width, cx + reach); column++) {
        const x = column + 0.5 - cx
        const y = row + 0.5 - cy
        const radius = (yy * x * x - 2 * xy * x * y + xx * y * y) / determinant
        const index = row * width + column
        if (0.9 * Math.exp(-0.5 * radius) < 0.5 || z > depth[index]!) continue
        owner[index] = 82
        depth[index] = z
      }
  }
  return { owner, depth }
}
async function figurePoses(): Promise<Counts> {
  // The library changes the depth range of a camera that it draws with, so the reference keeps its own.
  const [camera, judge] = [0, 1].map(() => {
    const made = new OrthographicCamera(-3.2, 3.2, 1.8, -1.8, 0, 10)
    made.position.z = 5
    made.updateMatrixWorld()
    return made
  }) as [OrthographicCamera, OrthographicCamera]
  const centres = robot()
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3))
  geometry.setAttribute('centre', new InstancedBufferAttribute(centres, 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  geometry.instanceCount = centres.length / 3
  const material = splatMaterial(robotColour)
  const result: Counts = { ellipses: centres.length / 3 === 287 ? 0 : 1 }
  const poses = {
    behind: { z: -2.5, turn: 0, lean: 0 },
    'in front': { z: 2.5, turn: 0, lean: 0 },
    through: { z: -0.23, turn: 0.7, lean: 0.35 },
  }
  for (const [name, { z, turn, lean }] of Object.entries(poses)) {
    const crate: Thing = {
      colour: crateColour,
      size: new Vector3(2, 2, 0.4),
      matrix: new Matrix4().setPosition(-0.7, -0.4, z),
    }
    const box = new Mesh(new BoxGeometry(2, 2, 0.4), flat(crateColour))
    box.applyMatrix4(crate.matrix)
    box.userData.owner = 41
    const body = new Mesh(geometry, material)
    body.frustumCulled = false
    body.rotation.set(lean, turn, 0)
    body.position.x = 0.3
    body.updateMatrixWorld()
    body.userData.owner = 82
    const scene = new Scene().add(body, box)
    const target = targetWithOwner()
    renderer.setMRT(owned)
    draw(target, scene, camera)
    renderer.setMRT(null)
    const expected = rasterRobot(centres, body.matrixWorld, crate, judge)
    // oxlint-disable-next-line no-await-in-loop -- one readback at a time
    const [picture, ids, depth] = [await read(target), unpackOwners(await read(target, 1)), await readDepth(target)]
    let owners = 0
    let wrong = 0
    let deep = 0
    let edges = 0
    const near = (index: number, wanted: number) => Math.abs(depth[index]! - expected.depth[wanted]!) <= 1 / 4096
    for (let index = 0; index < pixels; index++) {
      const id = expected.owner[index]!
      if (!inside(expected.owner, index)) continue
      if (ids[index] !== id) owners++
      const colour = id === 82 ? robotColour : id === 41 ? crateColour : [0, 0, 0]
      if (colour.some((channel, at) => picture[index * 4 + at] !== channel)) wrong++
      if (near(index, index)) continue
      // Where two ellipses of the figure meet, a pixel may round to either, as beside another thing.
      const beside = [-1, 1, -width, width, -width - 1, -width + 1, width - 1, width + 1]
      if (beside.some((step) => near(index, index + step))) edges++
      else deep++
    }
    Object.assign(result, { [name + ' owner']: owners, [name + ' colour']: wrong, [name + ' depth']: deep })
    result[name + ' depth, at an edge'] = edges
    target.dispose()
    target.depthTexture?.dispose()
    box.geometry.dispose()
    box.material.dispose()
  }
  geometry.dispose()
  material.dispose()
  return result
}

// The lit tile plane of A-01b as one full-screen step.
const bump = (value: number) => (value * 8 - Math.floor(value * 8) - 0.5) * 1.25
async function lightPlane(): Promise<Counts> {
  const side = 128
  const tiles = new Uint8Array(side * side * 4)
  for (let index = 0; index < side * side; index++) {
    const checker = (((index % side) >> 4) + (Math.floor(index / side) >> 4)) & 1
    tiles.set(checker ? [150, 160, 176, 255] : [118, 126, 146, 255], index * 4)
  }
  const picture = new DataTexture(tiles, side, side)
  picture.needsUpdate = true
  const sun = [-0.18, -0.25, 0.32] as const
  const lamps = [
    { colour: [1.5, 0.62, 0.17], x: 0.2, y: 0.33 },
    { colour: [0.15, 0.78, 1.55], x: 0.79, y: 0.73 },
  ] as const
  const node = Fn(() => {
    const at = screenUV.toVar()
    const normal = vec3(fract(at.mul(8)).sub(0.5).mul(1.25), 1).toVar()
    const offset = at.sub(vec2(0.405, 0.38)).toVar()
    const along = dot(offset, vec2(0.18, 0.25)).div(0.0949).clamp(0, 1)
    const post = offset.sub(vec2(0.18, 0.25).mul(along)).toVar()
    const shadow = select(dot(post, post).lessThan(0.0036), float(0.18), float(1))
    const key = dot(normal, vec3(...sun))
      .div(normal.length().mul(vec3(...sun).length()))
      .max(0)
    const light = vec3(key.mul(shadow).mul(0.5).add(0.14)).toVar()
    for (const { colour, x, y } of lamps) {
      const delta = vec2(x, y).sub(at).toVar()
      const ray = vec3(delta, 0.25).toVar()
      const falloff = float(1).sub(dot(delta, delta).mul(4)).max(0).toVar()
      const facing = dot(normal, ray).div(normal.length().mul(ray.length())).max(0)
      light.addAssign(vec3(...colour).mul(facing.mul(falloff).mul(falloff)))
    }
    const base = textureLoad(picture, ivec2(screenCoordinate.xy)).rgb.mul(255).round()
    return vec4(base.mul(light).add(0.5).floor().div(255), 1)
  })()
  const actual = await screen(node, side, side)
  const expected = new Uint8Array(side * side * 4)
  for (let index = 0; index < side * side; index++) {
    const at = [((index % side) + 0.5) / side, (Math.floor(index / side) + 0.5) / side] as const
    const normal = [bump(at[0]), bump(at[1]), 1] as const
    const size = Math.hypot(...normal)
    const lit = (ray: readonly [number, number, number]) =>
      Math.max(0, (normal[0] * ray[0] + normal[1] * ray[1] + ray[2]) / (size * Math.hypot(...ray)))
    const offset = [at[0] - 0.405, at[1] - 0.38] as const
    const along = Math.min(1, Math.max(0, (offset[0] * 0.18 + offset[1] * 0.25) / 0.0949))
    const post = (offset[0] - along * 0.18) ** 2 + (offset[1] - along * 0.25) ** 2
    const light = [0, 0, 0].fill(0.14 + 0.5 * lit(sun) * (post < 0.0036 ? 0.18 : 1))
    for (const { colour, x, y } of lamps) {
      const delta = [x - at[0], y - at[1]] as const
      const falloff = Math.max(0, 1 - 4 * (delta[0] ** 2 + delta[1] ** 2))
      const power = lit([...delta, 0.25]) * falloff * falloff
      for (let channel = 0; channel < 3; channel++) light[channel]! += colour[channel]! * power
    }
    for (let channel = 0; channel < 3; channel++)
      expected[index * 4 + channel] = Math.min(255, Math.floor(tiles[index * 4 + channel]! * light[channel]! + 0.5))
    expected[index * 4 + 3] = 255
  }
  picture.dispose()
  return { bytes: differing(actual, expected) }
}

// Two finishing steps over one lit room with a shadow map and a lightmap.
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const half = (bits: number) => {
  const exponent = (bits >> 10) & 31
  const fraction = bits & 1023
  const sign = bits >> 15 ? -1 : 1
  if (exponent === 31) return fraction ? NaN : sign * Infinity
  return exponent ? sign * 2 ** (exponent - 15) * (1 + fraction / 1024) : sign * 2 ** -14 * (fraction / 1024)
}
async function room(options: { shadow: boolean; lightmap: boolean }) {
  const map = new DataTexture(
    new Float32Array(16 * 16 * 4).map((_, index) => (index % 4 === 3 ? 1 : 0.2 + ((index * 7) % 32) / 40)),
    16,
    16,
  )
  map.type = FloatType
  map.channel = 0
  map.minFilter = map.magFilter = NearestFilter
  map.needsUpdate = true
  const material = new MeshStandardNodeMaterial({ color: linear([180, 150, 120]), roughness: 0.6 })
  if (options.lightmap) material.lightMap = map
  const floor = new Mesh(new PlaneGeometry(6, 6), material)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const box = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardNodeMaterial({ color: linear([90, 140, 200]) }))
  box.position.y = 0.6
  box.castShadow = true
  const sun = new DirectionalLight(0xffffff, 2.4)
  sun.position.set(2, 4, 3)
  sun.castShadow = options.shadow
  const scene = new Scene().add(floor, box, sun)
  const camera = new PerspectiveCamera(40, width / height, 0.1, 20)
  camera.position.set(0, 2.6, 5)
  camera.lookAt(0, 0.2, 0)
  const target = new RenderTarget(width, height, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  })
  renderer.shadowMap.enabled = options.shadow
  draw(target, scene, camera)
  renderer.shadowMap.enabled = false
  const values = Float32Array.from(await read(target), half)
  function free() {
    target.dispose()
    map.dispose()
    sun.dispose()
    for (const thing of [floor, box]) {
      thing.geometry.dispose()
      thing.material.dispose()
    }
  }
  return { target, values, free }
}
const curve = (x: Node<'vec3'>) => x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14))
async function looks(): Promise<Counts> {
  const lit = await room({ shadow: true, lightmap: true })
  const at = ivec2(screenCoordinate.xy)
  const scene = () => textureLoad(texture(lit.target.texture), at).rgb
  const thresholds = uniformArray<'float'>(bayer, 'float')
  const vintage = Fn(() => {
    const cell = uvec2(screenCoordinate.xy).mod(4).toVar()
    const steps = scene().mul(4).floor().div(4).add(scene()).mul(0.5)
    const fog = screenUV.y.oneMinus().mul(0.35)
    const colour = steps
      .mul(fog.oneMinus())
      .add(vec3(0.42, 0.5, 0.58).mul(fog))
      .clamp(0, 1)
    const threshold = float(thresholds.element(int(cell.x.add(cell.y.mul(4)))))
      .add(0.5)
      .div(16)
    return vec4(colour.mul(31).add(threshold).floor().min(31).div(31), 1)
  })()
  const modern = Fn(() =>
    vec4(
      curve(
        vec3(
          scene()
            .mul(vec3(1.05, 1, 0.92))
            .mul(0.9),
        ),
      )
        .clamp(0, 1)
        .sqrt(),
      1,
    ),
  )()
  const work = {
    vintage(rgb: number[], x: number, y: number) {
      const fog = (1 - (y + 0.5) / height) * 0.35
      const threshold = (bayer[(x % 4) + (y % 4) * 4]! + 0.5) / 16
      return rgb.map((value, channel) => {
        const stepped = (Math.floor(value * 4) / 4 + value) * 0.5
        const mixed = Math.min(1, Math.max(0, stepped * (1 - fog) + [0.42, 0.5, 0.58][channel]! * fog))
        return (Math.min(31, Math.floor(mixed * 31 + threshold)) / 31) * 255
      })
    },
    modern: (rgb: number[]) =>
      rgb.map((value, channel) => {
        const x = value * [1.05, 1, 0.92][channel]! * 0.9
        return Math.sqrt(Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)))) * 255
      }),
  }
  const result: Counts = {}
  for (const [name, node] of Object.entries({ vintage, modern })) {
    // oxlint-disable-next-line no-await-in-loop -- one readback at a time
    const bytes = await screen(node, width, height)
    let wrong = 0
    for (let index = 0; index < pixels; index++) {
      const rgb = [...lit.values.subarray(index * 4, index * 4 + 3)]
      const wanted = work[name as keyof typeof work](rgb, index % width, Math.floor(index / width))
      for (let channel = 0; channel < 3; channel++)
        if (Math.abs(bytes[index * 4 + channel]! - Math.round(wanted[channel]!)) > 1) wrong++
    }
    result[name] = wrong
  }
  for (const part of ['shadow', 'lightmap'] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one room at a time
    const without = await room({ shadow: true, lightmap: true, [part]: false })
    // A part that changes nothing took no part in the picture.
    result[part + ' missing'] = differing(without.values, lit.values, 0.01) > 1000 ? 0 : 1
    without.free()
  }
  lit.free()
  return result
}

// Owner ids in two 8-bit channels, and depth.
const ids = [1, 255, 256, 4097, 65535]
async function packedOwners(): Promise<Counts> {
  const camera = new OrthographicCamera(0, width, height, 0, 0, 100)
  camera.position.z = 50
  camera.updateMatrixWorld()
  const things = ids.map((id, index) => {
    const mesh = new Mesh(new PlaneGeometry(70, 90), flat([40 * index + 30, 200 - 30 * index, 90]))
    mesh.position.set(45 + index * 56, 60 + (index % 2) * 50, index * 7)
    mesh.userData.owner = id
    return mesh
  })
  const scene = new Scene().add(...things)
  const expected = new Uint16Array(pixels)
  const distance = new Float32Array(pixels).fill(1)
  for (const [index, { position }] of things.entries())
    for (let row = 0; row < height; row++)
      for (let column = 0; column < width; column++)
        if (Math.abs(column + 0.5 - position.x) < 35 && Math.abs(height - row - 0.5 - position.y) < 45) {
          expected[row * width + column] = ids[index]!
          distance[row * width + column] = (50 - position.z) / 100
        }
  const main = new RenderTarget(width, height)
  draw(main, scene, camera)
  const before = await read(main)
  const target = targetWithOwner()
  renderer.setMRT(owned)
  draw(target, scene, camera)
  renderer.setMRT(null)
  const found = unpackOwners(await read(target, 1))
  const depth = await readDepth(target)
  draw(main, scene, camera)
  const after = await read(main)
  for (const thing of things) {
    thing.geometry.dispose()
    thing.material.dispose()
  }
  main.dispose()
  target.dispose()
  target.depthTexture?.dispose()
  return {
    owner: differing(found, expected),
    // One step of 24 bits, and the rounding of the 32-bit numbers that carry it here.
    depth: differing(depth, distance, 1.5 / 16777215 + 2 ** -24),
    'main frame': differing(after, before),
  }
}

const checks = {
  'pixel sprites': sprites,
  'layers, both cameras': () => layers(false),
  'batched layers, both cameras': () => layers(true),
  'figure in three poses': figurePoses,
  'light plane': lightPlane,
  looks,
  'packed owner ids and depth': packedOwners,
}

export async function checkLibrary(webgl2: boolean) {
  const canvas = document.createElement('canvas')
  renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL: webgl2 })
  await renderer.init()
  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.setClearColor(0x000000, 1)
  const problems: string[] = []
  renderer.onError = (problem: unknown) => problems.push(JSON.stringify(problem))
  const results: Record<string, Counts> = {}
  for (const [name, check] of Object.entries(checks))
    // oxlint-disable-next-line no-await-in-loop -- one renderer draws the checks in turn
    results[name] = await check()
  const backend = 'isWebGPUBackend' in renderer.backend ? 'webgpu' : 'webgl2'
  const adapter = backend === 'webgpu' ? (await navigator.gpu.requestAdapter())?.info : undefined
  const gl = backend === 'webgl2' ? (renderer.getContext() as WebGL2RenderingContext) : undefined
  const names = gl?.getExtension('WEBGL_debug_renderer_info')
  const device = gl
    ? String(gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
    : [adapter?.vendor, adapter?.architecture, adapter?.description].filter(Boolean).join(' ')
  const error = gl?.getError() ?? 0
  if (error) problems.push('WebGL error ' + error)
  await renderer.dispose()
  return { backend, device, results, problems }
}
