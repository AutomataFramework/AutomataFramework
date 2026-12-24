import {
  AdditiveBlending,
  Mesh,
  MeshBasicNodeMaterial,
  OrthographicCamera,
  PlaneGeometry,
  RenderTarget,
  Scene,
  WebGPURenderer,
  type Node,
} from 'three/webgpu'
import { cubeTexture, int, ivec2, screenCoordinate, texture as textureNode, textureLoad, vec2, vec3 } from 'three/tsl'
import {
  openRenderOwner,
  setOwner,
  stopRenderOwner,
  unpackDepth,
  unpackOwner,
  type GpuTexture,
  type RenderOwner,
} from '../../../src/render.ts'
import { createEngine, openRenderer, rendererShared } from '../../../src/index.ts'

type Api = 'webgpu' | 'webgl2'
const options = (api: Api) => (api === 'webgl2' ? ({ api } as const) : {})
const open = (api: Api, canvas = document.createElement('canvas')) => openRenderOwner(canvas, options(api))
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
async function caught(work: () => unknown) {
  try {
    await work()
    return 'nothing was thrown'
  } catch (error) {
    return (error as Error).message
  }
}

// What the page asked the GPU for and has not given back. A lost context and a destroyed device keep nothing.
type Held = { kind: string; gone: () => boolean }
const held = new Map<object, Held>()
function countObjects() {
  const contexts = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, ...args: never[]) {
    const context = (contexts as (...given: never[]) => unknown).apply(this, args)
    if (context instanceof WebGL2RenderingContext)
      held.set(context, { kind: 'context', gone: () => context.isContextLost() })
    return context
  } as typeof contexts
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: object[]) => object>
  for (const kind of ['Buffer', 'Texture', 'Program', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Sampler']) {
    const create = gl['create' + kind]!
    const remove = gl['delete' + kind]!
    gl['create' + kind] = function made(this: WebGL2RenderingContext) {
      const object = create.call(this)
      held.set(object, { kind: kind.toLowerCase(), gone: () => this.isContextLost() })
      return object
    }
    gl['delete' + kind] = function removed(this: WebGL2RenderingContext, object: object) {
      held.delete(object)
      return remove.call(this, object)
    }
  }
  const destroyed = new WeakSet<object>()
  const requestDevice = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function request(this: GPUAdapter, ...args) {
    const device = await requestDevice.apply(this, args)
    held.set(device, { kind: 'device', gone: () => destroyed.has(device) })
    const destroy = device.destroy.bind(device)
    device.destroy = () => {
      destroyed.add(device)
      return destroy()
    }
    return device
  }
  for (const kind of ['Buffer', 'Texture'] as const) {
    const device = GPUDevice.prototype as unknown as Record<string, (...args: object[]) => { destroy(): void }>
    const create = device['create' + kind]!
    device['create' + kind] = function made(this: GPUDevice, ...args: object[]) {
      const object = create.apply(this, args)
      held.set(object, { kind: kind.toLowerCase(), gone: () => destroyed.has(this) })
      const destroy = object.destroy.bind(object)
      object.destroy = () => {
        held.delete(object)
        destroy()
      }
      return object
    }
  }
}
countObjects()
function counts() {
  const found: Record<string, number> = {}
  for (const { kind, gone } of held.values()) if (!gone()) found[kind] = (found[kind] ?? 0) + 1
  return found
}

function camera(width: number, height: number) {
  const made = new OrthographicCamera(0, width, height, 0, 0, 100)
  made.position.z = 50
  return made
}
function plane(colour: number, [x, y, z]: readonly number[], [width, height]: readonly number[], owner = 0) {
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicNodeMaterial({ color: colour }))
  mesh.position.set(x!, y!, z!)
  mesh.name = 'plane ' + owner
  setOwner(mesh, owner)
  return mesh
}
function free(things: readonly Mesh[]) {
  for (const { geometry, material } of things) {
    geometry.dispose()
    ;(material as MeshBasicNodeMaterial).dispose()
  }
}
function draw(
  { renderer }: RenderOwner,
  target: RenderTarget | null,
  scene: Scene,
  view: OrthographicCamera,
  clear = true,
) {
  renderer.setRenderTarget(target)
  renderer.autoClear = clear
  renderer.render(scene, view)
  renderer.autoClear = true
  renderer.setRenderTarget(null)
}

/** One short run: pictures, buffers, a target with every part, a draw to it and to the canvas, and a read. */
async function play(owner: RenderOwner) {
  owner.targets.resize(33, 17)
  owner.targets.add('colour', { format: 'rgba8unorm' })
  owner.targets.add('owner', { format: 'rgba8unorm' })
  owner.targets.add('depth', { format: 'depth24plus' })
  const [colour, ids, depth] = ['colour', 'owner', 'depth'].map((name) => owner.targets.get(name)) as [
    GpuTexture,
    GpuTexture,
    GpuTexture,
  ]
  const mesh = plane(0x336699, [10, 8, 0], [12, 9], 7)
  const scene = new Scene().add(mesh)
  draw(owner, owner.target([colour, ids], depth), scene, camera(33, 17))
  const pixels = await owner.read(colour)
  await owner.read(depth)
  owner.renderer.setSize(33, 17, false)
  owner.renderer.render(scene, camera(33, 17))
  await nextFrame()
  free([mesh])
  return [...pixels.subarray((8 * 33 + 10) * 4, (8 * 33 + 10) * 4 + 4)]
}
export async function newCanvases(api: Api) {
  const colours = new Set<string>()
  const memory: Record<string, number>[] = []
  for (let index = 0; index < 40; index++) {
    // oxlint-disable-next-line no-await-in-loop -- each renderer ends before the next one opens
    const owner = await open(api)
    // oxlint-disable-next-line no-await-in-loop
    colours.add(String(await play(owner)))
    // oxlint-disable-next-line no-await-in-loop
    await owner.destroy()
    const { attributes, textures, programs, renderTargets } = owner.renderer.info.memory
    memory.push({ attributes, textures, programs, renderTargets })
  }
  return { left: counts(), library: memory.at(-1), colours: [...colours] }
}
export async function oneCanvas(api: Api) {
  const canvas = document.createElement('canvas')
  const first = await open(api, canvas)
  const loaded = first.buffer('loaded', 'vertex', new Float32Array(9), 3)
  await play(first)
  first.shutdown()
  const after = { first: counts(), last: {} as Record<string, number> }
  let same = true
  for (let index = 1; index < 40; index++) {
    // oxlint-disable-next-line no-await-in-loop -- one run follows another
    const owner = await open(api, canvas)
    same &&= owner === first
    // oxlint-disable-next-line no-await-in-loop
    await play(owner)
    owner.shutdown()
  }
  after.last = counts()
  const { buffers } = first.bytes()
  await first.destroy()
  return { ...after, same, loaded: buffers === loaded.bytes, reopened: await caught(() => open(api, canvas)) }
}
/** A check of the library: `dispose` alone leaves a canvas that can be opened again. */
export async function disposeAlone(api: Api) {
  const canvas = document.createElement('canvas')
  const colours: number[][] = []
  for (let index = 0; index < 3; index++) {
    const renderer = new WebGPURenderer({ canvas, forceWebGL: api === 'webgl2' })
    // oxlint-disable-next-line no-await-in-loop -- one renderer follows another on the canvas
    await renderer.init()
    const target = new RenderTarget(4, 4)
    const mesh = plane(0xffffff, [2, 2, 0], [8, 8])
    renderer.setRenderTarget(target)
    renderer.render(new Scene().add(mesh), camera(4, 4))
    // oxlint-disable-next-line no-await-in-loop
    colours.push([...(await renderer.readRenderTargetPixelsAsync(target, 0, 0, 1, 1))])
    // oxlint-disable-next-line no-await-in-loop
    await renderer.dispose()
  }
  return colours
}
export async function endings(api: Api) {
  const canvas = document.createElement('canvas')
  const owner = await open(api, canvas)
  const key = rendererShared('render owner', { create: () => owner, stop: stopRenderOwner })
  const engine = createEngine()
  engine.shared(key)
  const { plan } = await engine.build()
  const renderer = await openRenderer(plan, { parent: document.body })
  renderer.shared(key)
  // A renderer that cannot end, so the report of it can be read.
  owner.renderer.dispose = () => Promise.reject(Error('the device was busy'))
  const returned: unknown = renderer.destroy()
  const reopened = await caught(() => open(api, canvas))
  const same = owner.destroy() === owner.destroy()
  const ended = await caught(() => owner.destroy())
  return { returned: returned === undefined, reopened, same, ended }
}

/** The ids of a pick, and the main picture before it and after it. */
export async function pick(api: Api) {
  const owner = await open(api)
  const [width, height] = [230, 60] as const
  const ids = [1, 255, 256, 4097, 65535]
  const things = ids.map((id, index) => plane(0x204060 + index * 0x101010, [25 + index * 45, 30, index], [30, 40], id))
  const scene = new Scene().add(...things)
  const view = camera(width, height)
  const main = owner.renderTexture('main', { width, height, colour: 'rgba8unorm', depth: true })
  draw(owner, main.target, scene, view)
  const before = await main.read()
  const label = { width, height, use: ['read', 'target'] } as const
  const colour = owner.texture('pick', { ...label, format: 'rgba8unorm' })
  const picked = owner.texture('owner', { ...label, format: 'rgba8unorm' })
  const depth = owner.texture('pick depth', { ...label, format: 'depth24plus' })
  draw(owner, owner.target([colour, picked], depth), scene, view)
  const found = unpackOwner(await owner.read(picked))
  const depths = unpackDepth(await owner.read(depth))
  draw(owner, main.target, scene, view)
  const after = await main.read()
  let wrong = 0
  let deep = 0
  for (let index = 0; index < width * height; index++) {
    const x = (index % width) + 0.5
    const y = Math.floor(index / width) + 0.5
    const slot = things.findIndex(({ position }) => Math.abs(x - position.x) < 15 && Math.abs(y - 30) < 20)
    if (found[index] !== (ids[slot] ?? 0)) wrong++
    if (Math.abs(depths[index]! - (slot < 0 ? 1 : (50 - slot) / 100)) > 2e-7) deep++
  }
  const tooBig = await caught(() => {
    const crate = new Mesh()
    crate.name = 'crate'
    setOwner(crate, 65536)
  })
  free(things)
  await owner.destroy()
  return { wrong, deep, mainChanged: before.filter((value, index) => value !== after[index]).length, tooBig }
}
/** A solid thing, then a half-clear one and an additive one in front of it, drawn by a pass with no owner picture. */
export async function blendedPick(api: Api) {
  const owner = await open(api)
  const label = { width: 64, height: 32, use: ['read', 'target'] } as const
  const colour = owner.texture('colour', { ...label, format: 'rgba8unorm' })
  const ids = owner.texture('owner', { ...label, format: 'rgba8unorm' })
  const depth = owner.texture('depth', { ...label, format: 'depth24plus' })
  const view = camera(64, 32)
  const solid = plane(0x414040, [32, 16, 0], [64, 32], 300)
  const clear = plane(0xff0000, [16, 16, 5], [32, 32], 9)
  Object.assign(clear.material, { transparent: true, opacity: 0.5, depthWrite: false })
  const glow = plane(0x002000, [48, 16, 5], [32, 32], 9)
  Object.assign(glow.material, { transparent: true, blending: AdditiveBlending, depthWrite: false })
  draw(owner, owner.target([colour, ids], depth), new Scene().add(solid), view)
  draw(owner, owner.target([colour], depth), new Scene().add(clear, glow), view, false)
  const found = new Set(unpackOwner(await owner.read(ids)))
  const pixels = await owner.read(colour)
  free([solid, clear, glow])
  await owner.destroy()
  return { ids: [...found], clear: [...pixels.subarray(0, 3)], glow: [...pixels.subarray(48 * 4, 48 * 4 + 3)] }
}

export async function givenColours(api: Api) {
  const owner = await open(api)
  const atlas = new Uint8Array(256 * 3 * 4)
  for (let index = 0; index < 768; index++)
    atlas.set([index % 256, (index * 7) % 256, (index * 31) % 256, 255], index * 4)
  const image = owner.texture('palette', { width: 256, height: 3, format: 'rgba8unorm', use: ['read'] })
  image.write(atlas)
  const material = new MeshBasicNodeMaterial({ map: image.texture })
  const sheet = new Mesh(new PlaneGeometry(256, 3), material)
  sheet.position.set(128, 1.5, 0)
  // The first row of a picture is its top row, and a plane has the top at the end of its coordinates.
  const flip = sheet.geometry.getAttribute('uv')
  for (let index = 0; index < flip.count; index++) flip.setY(index, 1 - flip.getY(index))
  const target = owner.renderTexture('colours', { width: 256, height: 3, colour: 'rgba8unorm' })
  draw(owner, target.target, new Scene().add(sheet), camera(256, 3))
  const drawn = await target.read()
  const white = plane(0xffffff, [128, 1.5, 0], [256, 3])
  Object.assign(white.material, { transparent: true, opacity: 0.5 })
  const back = plane(0x000000, [128, 1.5, -1], [256, 3])
  draw(owner, target.target, new Scene().add(back, white), camera(256, 3))
  const [half] = await target.read()
  const grey = plane(0x808080, [128, 1.5, 0], [256, 3])
  draw(owner, target.target, new Scene().add(grey), camera(256, 3))
  const [tint] = await target.read()
  free([sheet, white, back, grey])
  await owner.destroy()
  return { palette: atlas.filter((value, index) => value !== drawn[index]).length, half, tint }
}

const at = (x: number, y: number) => ivec2(x, y) as unknown as Node<'ivec2'>
const uvAt = (x: number, y: number) => vec2(x, y) as unknown as Node<'vec2'>
const solid = (value: number, size = 4) => new Uint8Array(size).fill(value)
/** Every kind of picture that the owner makes, written with known numbers and sampled by a shader. */
export async function pictures(api: Api) {
  const owner = await open(api)
  const target = owner.renderTexture('out', { width: 3, height: 5, colour: 'rgba8unorm' })
  const one = new Mesh(new PlaneGeometry(3, 5))
  one.position.set(1.5, 2.5, 0)
  async function sample(colour: Node<'vec4'>) {
    const material = new MeshBasicNodeMaterial()
    material.colorNode = colour
    one.material = material as never
    draw(owner, target.target, new Scene().add(one), camera(3, 5))
    material.dispose()
    return target.read()
  }
  const pixel = async (colour: Node<'vec4'>) => [...(await sample(colour)).subarray(0, 4)]
  const read = ['read'] as const

  // Odd sizes, so padded rows and a flip would show.
  const flat = owner.texture('flat', { width: 3, height: 5, format: 'rgba8unorm', use: read })
  const numbers = Uint8Array.from({ length: 60 }, (_, index) => (index % 4 === 3 ? 255 : index * 4))
  flat.write(numbers)
  const copied = await sample(textureLoad(textureNode(flat.texture), ivec2(screenCoordinate.xy)))
  const own = await owner.read(flat)

  const levels = owner.texture('levels', { width: 2, height: 2, format: 'rgba8unorm', mipLevels: 2, use: read })
  levels.write(solid(10, 16))
  levels.write(solid(200), { mipLevel: 1 })
  const array = owner.texture('array', {
    width: 1,
    height: 1,
    layers: 3,
    shape: 'array',
    format: 'rgba8unorm',
    use: read,
  })
  for (const layer of [0, 1, 2]) array.write(solid(50 + layer * 50), { layer })
  const cube = owner.texture('cube', { width: 1, height: 1, shape: 'cube', format: 'rgba8unorm', use: read })
  for (const layer of [0, 1, 2, 3, 4, 5]) cube.write(solid(20 + layer * 40), { layer })
  const wide = (wrap: 'clamp' | 'repeat', filter: 'linear' | 'nearest', across: number) => {
    const made = owner.texture(wrap + filter, { width: 2, height: 1, format: 'rgba8unorm', wrap, filter, use: read })
    made.write(new Uint8Array([0, 0, 0, 255, 200, 200, 200, 255]))
    return textureNode(made.texture).sample(uvAt(across, 0.5)).level(int(0))
  }
  const context = new OffscreenCanvas(3, 5).getContext('2d')!
  context.putImageData(new ImageData(new Uint8ClampedArray(numbers), 3, 5), 0, 0)
  const bitmap = owner.texture('bitmap', { width: 3, height: 5, format: 'rgba8unorm', use: read })
  bitmap.write(await createImageBitmap(context.canvas))
  const floats = owner.texture('floats', { width: 1, height: 1, format: 'rgba32float', use: read })
  floats.write(new Float32Array([0.25, 0.5, 0.75, 1]))
  const side = (x: number, y: number, z: number) => pixel(cubeTexture(cube.texture as never, vec3(x, y, z)))
  const result = {
    copied: copied.filter((value, index) => value !== numbers[index]).length,
    own: own.filter((value, index) => value !== numbers[index]).length,
    levels: [
      await pixel(textureNode(levels.texture).sample(uvAt(0.5, 0.5)).level(int(0))),
      await pixel(textureNode(levels.texture).sample(uvAt(0.5, 0.5)).level(int(1))),
    ].map(([red]) => red),
    layers: [
      await pixel(textureNode(array.texture).sample(uvAt(0.5, 0.5)).depth(int(0))),
      await pixel(textureNode(array.texture).sample(uvAt(0.5, 0.5)).depth(int(2))),
    ].map(([red]) => red),
    sides: [await side(1, 0, 0), await side(-1, 0, 0), await side(0, 1, 0), await side(0, 0, -1)].map(([red]) => red),
    clamped: (await pixel(wide('clamp', 'nearest', 1.25)))[0],
    repeated: (await pixel(wide('repeat', 'nearest', 1.25)))[0],
    smooth: (await pixel(wide('repeat', 'linear', 1.5)))[0],
    bitmap: (await sample(textureLoad(textureNode(bitmap.texture), ivec2(screenCoordinate.xy)))).filter(
      (value, index) => value !== numbers[index],
    ).length,
    floats: await pixel(textureLoad(textureNode(floats.texture), at(0, 0))),
    bytes: owner.bytes().textures,
    errors: [
      await caught(() => flat.write(solid(1))),
      await caught(() => flat.write(solid(1), { layer: 1 })),
      await caught(() => flat.write(solid(1), { layer: -1 })),
      await caught(() => flat.write(solid(1), { layer: 0.5 })),
      await caught(() => target.texture.write(solid(1, 60))),
      await caught(() => owner.texture('deep', { width: 1, height: 1, format: 'depth24plus', use: read })),
      await caught(() =>
        owner.texture('big', { width: 2, height: 2, format: 'rgba8unorm', mipLevels: 2, use: ['target'] }),
      ),
    ],
  }
  for (const made of [flat, levels, array, cube, bitmap, floats]) made.destroy()
  await owner.destroy()
  return { ...result, left: owner.bytes() }
}

export async function givenBuffers(api: Api) {
  const owner = await open(api)
  const target = owner.renderTexture('out', { width: 4, height: 1, colour: 'rgba8unorm' })
  const corners = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0])
  const position = owner.buffer('corners', 'vertex', corners, 3)
  corners.fill(9)
  const index = owner.buffer('order', 'index', new Uint16Array([0, 1, 2, 2, 1, 3]))
  const geometry = new PlaneGeometry()
  geometry.setAttribute('position', position.attribute)
  geometry.setIndex(index.attribute)
  const mesh = new Mesh(geometry, new MeshBasicNodeMaterial({ color: 0xffffff }))
  const row = async () => {
    draw(owner, target.target, new Scene().add(mesh), camera(4, 1))
    return [...(await target.read())].filter((_, channel) => channel % 4 === 0)
  }
  const before = await row()
  // The right edge moves from 1 to 3.
  for (const corner of [1, 3]) position.write(new Float32Array([3]), corner * 12)
  const after = await row()
  const bytes = owner.bytes().buffers
  const error = await caught(() => position.write(new Float32Array(2), 44))
  index.destroy()
  const freed = owner.bytes().buffers
  free([mesh])
  await owner.destroy()
  return { before, after, bytes, freed, error }
}

export async function views(api: Api) {
  const owner = await open(api)
  const { targets } = owner
  // The library counts frames from its first draw on.
  owner.renderer.render(new Scene(), camera(1, 1))
  targets.resize(100, 50)
  targets.add('light', { format: 'rgba16float', scale: 0.5, history: true })
  const first = targets.get('light')
  const start = {
    size: [first.description.width, first.description.height],
    before: targets.previous('light') === undefined,
  }
  await nextFrame()
  const kept = targets.previous('light') === first
  const second = targets.get('light')
  await nextFrame()
  // Two pictures take turns, and no third one is made.
  const turns = targets.previous('light') === second && targets.get('light') === first
  const bytes = owner.bytes().textures
  targets.forget()
  const forgotten = targets.previous('light') === undefined
  await nextFrame()
  targets.get('light')
  targets.resize(200, 50)
  const resized = targets.previous('light') === undefined && targets.get('light').description.width === 100
  const missing = await caught(() => targets.get('fog'))
  owner.shutdown()
  const empty = owner.bytes().textures
  await owner.destroy()
  return { start, kept, turns, different: second !== first, bytes, forgotten, resized, missing, empty }
}
export async function gpu(api: Api) {
  const owner = await open(api)
  const { api: runs, name, limits, features } = owner.gpu
  const canvasTarget = owner.renderer.needsFrameBufferTarget
  await owner.destroy()
  return { runs, name, limits, features: features.size, canvasTarget }
}
