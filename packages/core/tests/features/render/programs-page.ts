import { Mesh, OrthographicCamera, Scene } from 'three/webgpu'
import { Fn, expression, float, uniform, vec4 } from 'three/tsl'
import {
  openRenderOwner,
  pipelineEntry,
  programGeometry,
  setInputs,
  type DrawState,
  type RenderOwner,
  type ShaderSource,
  type TextureFormat,
} from '../../../src/render.ts'

type Api = 'webgpu' | 'webgl2'
const open = (api: Api) => openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
async function caught(work: () => unknown) {
  try {
    await work()
    return 'nothing was thrown'
  } catch (error) {
    return (error as Error).message
  }
}
/** Collects what the page writes as an error while `work` runs. */
async function written(work: (lines: string[]) => Promise<void>) {
  const lines: string[] = []
  const { error } = console
  console.error = (...parts: unknown[]) => lines.push(parts.join(' '))
  try {
    await work(lines)
  } finally {
    console.error = error
  }
  return lines
}

const plain = { features: [], parameters: [], inputs: [] } as const
const flat = (name: string, red: number): ShaderSource => ({
  ...plain,
  name,
  build: () => ({ colour: vec4(red, 0.5, 0, 1) }),
})
/** The text names a value that is nowhere, so the library writes it and no backend compiles it. */
const broken = (name: string): ShaderSource => ({
  ...plain,
  name,
  features: ['SPARKS'],
  parameters: [{ name: 'levels', type: 'u32', default: 4 }],
  build: ({ choice }) => ({
    colour: vec4(expression('missingValue', 'float') as never, choice.parameters.levels as number, 0, 1),
  }),
})
const entry = (source: ShaderSource, state?: DrawState, targets: readonly TextureFormat[] = ['rgba8unorm']) =>
  pipelineEntry(source, { ...(state && { state }), targets, geometry: 'card' })

export async function warm(api: Api) {
  const owner = await open(api)
  const { programs, renderer } = owner
  const good = flat('current', 1)
  const bad = broken('planted')
  programs.add([good, bad])
  const missingInput: ShaderSource = {
    ...plain,
    name: 'undeclared',
    build: ({ input }) => ({ colour: input('absent') }),
  }
  programs.add([missingInput])
  const current = entry(good)
  const manifest = { format: 1, id: 'pipelines', kind: 'pipelines' } as const
  const progress: number[] = []
  const built = await programs.warmPipelines(
    {
      ...manifest,
      entries: [
        entry(flat('gone', 0)),
        { ...current, id: 'old feature', choice: { features: ['smoke'] } },
        { ...current, id: 'old parameter', choice: { parameters: { amount: 2 } } },
        current,
      ],
    },
    (value) => progress.push(value),
  )
  const inputError = await caught(() => programs.warmPipelines({ ...manifest, entries: [entry(missingInput)] }))
  const brokenEntry = pipelineEntry(bad, {
    choice: { features: ['SPARKS'] },
    targets: ['rgba8unorm'],
    geometry: 'card',
  })
  const compile = renderer.compileAsync.bind(renderer)
  let settled: Promise<void> | undefined
  renderer.compileAsync = (...args) => (settled = compile(...args))
  const message = await caught(() => programs.warmPipelines({ ...manifest, entries: [brokenEntry] }))
  if (!settled) throw Error('The broken program was never compiled')
  await settled
  const seen = programs.seen()
  await owner.destroy()
  return { message, inputError, built, progress, seen: seen.map(({ source }) => source) }
}

export async function build(api: Api) {
  const owner = await open(api)
  const { programs } = owner
  const [first, second, third] = [broken('first'), broken('second'), broken('third')]
  const good = flat('good', 1)
  programs.add([first, second, third, good])
  const messages: string[] = []
  const lines = await written(async () => {
    for (const planted of [
      pipelineEntry(first, {
        choice: { features: ['SPARKS'] },
        targets: ['rgba8unorm', 'depth24plus'],
        geometry: 'card',
      }),
      entry(second),
      entry(third, { cull: 'back' }),
      entry(first),
      entry(first),
    ])
      // oxlint-disable-next-line no-await-in-loop -- the order is what the test is about
      messages.push(await caught(() => programs.build(planted)))
    await programs.build(entry(good))
  })
  const result = {
    messages,
    lines,
    errors: [first, second, good].map((source) => programs.program(source).error !== undefined),
    ready: [first, good].map((source) => programs.program(source).ready),
    seen: programs.seen().map(({ source }) => source),
  }
  await owner.destroy()
  return result
}

/** A device that was made without one feature that its adapter has. */
async function withoutFeature<Result>(name: string, work: () => Promise<Result>) {
  const features = Object.getOwnPropertyDescriptor(GPUAdapter.prototype, 'features')!
  Object.defineProperty(GPUAdapter.prototype, 'features', {
    configurable: true,
    get(this: GPUAdapter) {
      return new Set([...(features.get!.call(this) as Set<string>)].filter((feature) => feature !== name))
    },
  })
  try {
    return await work()
  } finally {
    Object.defineProperty(GPUAdapter.prototype, 'features', features)
  }
}
export async function missingFeature() {
  const owner = await withoutFeature('float32-blendable', () => open('webgpu'))
  const { programs } = owner
  const [blended, solid] = [flat('blended', 1), flat('solid', 1)]
  programs.add([blended, solid])
  const targets = ['rgba32float'] as const
  const [bad, fine] = [
    entry(blended, { blend: 'over' }, targets),
    entry(solid, { depth: { test: true, write: false } }, targets),
  ]
  const messages: string[] = []
  const lines = await written(async () => {
    messages.push(await caught(() => programs.build(bad)), await caught(() => programs.build(fine)))
    messages.push(
      await caught(() => programs.build(bad)),
      await caught(() => programs.build(entry(blended, undefined, targets))),
    )
  })
  const result = {
    messages,
    lines,
    text: programs.text(bad.id),
    equal: JSON.stringify(programs.text(bad.id)) === JSON.stringify(programs.text(fine.id)),
    ready: programs.program(solid, undefined, { depth: { test: true, write: false } }).ready,
  }
  await owner.destroy()
  return result
}

const camera = new OrthographicCamera(0, 8, 4, 0, 0, 10)
camera.position.z = 5
const corners = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]
/** A square of 4 pixels, on the left or on the right. */
function square(owner: RenderOwner, source: ShaderSource, left: number) {
  const mesh = new Mesh(programGeometry('card', { position: corners }), owner.programs.program(source).material)
  mesh.position.set(left, 0, 0)
  mesh.scale.set(4, 4, 1)
  return mesh
}
function stage(owner: RenderOwner, ...things: Mesh[]) {
  const target = owner.renderTexture('picture', { width: 8, height: 4, colour: 'rgba8unorm', depth: true })
  const scene = new Scene().add(...things)
  return {
    draw() {
      owner.renderer.setRenderTarget(target.target)
      owner.renderer.render(scene, camera)
      owner.renderer.setRenderTarget(null)
    },
    async read() {
      const pixels = await target.read()
      return [[...pixels.subarray(0, 4)], [...pixels.subarray(28, 32)]]
    },
  }
}
export async function overSky(api: Api) {
  const owner = await open(api)
  const sky = square(owner, { ...plain, name: 'sky', build: () => ({ colour: vec4(0, 0, 1, 1) }) }, 0)
  const rain: ShaderSource = { ...plain, name: 'rain', build: () => ({ colour: vec4(1, 0, 0, 0.25) }) }
  const drop = new Mesh(sky.geometry, owner.programs.program(rain, {}, { blend: 'over' }).material)
  drop.scale.copy(sky.scale)
  drop.position.z = 1
  try {
    const view = stage(owner, sky, drop)
    view.draw()
    return (await view.read())[0]
  } finally {
    sky.geometry.dispose()
    await owner.destroy()
  }
}

/** One broken draw beside a good one, on a render owner that has built nothing. */
export async function draw(api: Api) {
  const owner = await open(api)
  const { programs } = owner
  const [bad, good] = [broken('bad'), flat('good', 1)]
  let pixels: number[][] = []
  const things = [square(owner, bad, 0), square(owner, good, 4)]
  const { draw: frame, read } = stage(owner, ...things)
  let thrown = 'nothing was thrown'
  const lines = await written(async () => {
    for (let index = 0; index < 8; index++) {
      // oxlint-disable-next-line no-await-in-loop -- one frame follows another
      thrown = await caught(frame)
      // oxlint-disable-next-line no-await-in-loop
      await nextFrame()
    }
    pixels = await read()
    owner.shutdown()
  })
  const { error } = programs.program(bad)
  const result = {
    thrown,
    lines,
    error,
    good: programs.program(good).error,
    pixels,
    seen: programs.seen().map(({ source }) => source),
  }
  for (const { geometry } of things) geometry.dispose()
  await owner.destroy()
  return result
}
export async function drawBesideBuild(api: Api) {
  const owner = await open(api)
  const { programs } = owner
  const [bad, good] = [broken('bad'), flat('good', 1)]
  programs.add([good])
  const thing = square(owner, bad, 0)
  const { draw: frame } = stage(owner, thing)
  let built = false
  const lines = await written(async () => {
    const opened = programs.build(entry(good))
    // The build opens in the next microtask, and the draw comes while it waits.
    await Promise.resolve()
    frame()
    built = (await opened) === programs.program(good)
    for (let index = 0; index < 6; index++) {
      // oxlint-disable-next-line no-await-in-loop -- one frame follows another
      await nextFrame()
      frame()
    }
    owner.shutdown()
  })
  const result = { built, lines, bad: programs.program(bad).error, good: programs.program(good).error }
  thing.geometry.dispose()
  await owner.destroy()
  return result
}

/** What a caller gets wrong, and what a function of a program throws while the library writes its text. */
export async function mistakes(api: Api) {
  const owner = await open(api)
  const { programs } = owner
  const source: ShaderSource = {
    name: 'tinted',
    features: ['SHINE'],
    parameters: [{ name: 'levels', type: 'u32', default: 4 }],
    inputs: [{ name: 'tint', type: 'vec4' }],
    build: ({ input, choice }) => ({ colour: choice.features.includes('SHINE') ? input('shine') : input('tint') }),
  }
  const thrower: ShaderSource = {
    ...plain,
    name: 'thrower',
    build: () => ({
      colour: Fn(() => {
        throw Error('the table is empty')
      })() as never,
    }),
  }
  programs.add([source, thrower])
  const thing = square(owner, source, 0)
  thing.name = 'crate'
  const { draw: frame, read } = stage(owner, thing)
  const messages: string[] = []
  const lines = await written(async () => {
    for (const work of [
      () => programs.program(source, { features: ['GLOW'] }),
      () => programs.program(source, { parameters: { depth: 1 } }),
      () => programs.program(source, { features: ['SHINE'] }),
      () => programs.add([{ ...source }]),
      () => programs.build({ ...entry(source), source: 'gone' }),
      () => programs.build(entry(thrower)),
      frame,
      () => {
        setInputs(thing, { tint: [1, 0, 0] })
        frame()
      },
      () => {
        setInputs(thing, { tint: [1, 0, 0, 1], shade: 1 })
        frame()
      },
    ])
      // oxlint-disable-next-line no-await-in-loop -- each one follows the last
      messages.push(await caught(work))
  })
  setInputs(thing, { tint: [0, 1, 0, 1] })
  frame()
  const [pixel] = await read()
  const handle = programs.program(source)
  const equal = [
    programs.program(source, { features: [], parameters: { levels: 4 } }, { blend: 'none' }) === handle,
    programs.program(source, { parameters: { levels: 5 } }) !== handle,
    programs.program(source, {}, { blend: 'add' }) !== handle,
  ]
  thing.geometry.dispose()
  await owner.destroy()
  return { messages, lines, pixel, equal, key: handle.key }
}

/** Equal programs drawn with other inputs, and an extra output that goes to the target with its name. */
export async function outputs(api: Api) {
  const owner = await open(api)
  const label = { width: 8, height: 4, use: ['read', 'target'], format: 'rgba8unorm' } as const
  const [colour, ids, glow] = ['colour', 'owner', 'glow'].map((name) => owner.texture(name, label)) as [
    never,
    never,
    never,
  ]
  const own = uniform(0.2)
  const source: ShaderSource = {
    ...plain,
    name: 'glowing',
    inputs: [{ name: 'tint', type: 'vec4' }],
    build: ({ input }) => ({ colour: input('tint'), outputs: { glow: vec4(own, float(0.4), 0, 1) } }),
  }
  const things = [square(owner, source, 0), square(owner, source, 4)]
  setInputs(things[0]!, { tint: [1, 0, 0, 1] })
  setInputs(things[1]!, { tint: [0, 0, 1, 1] })
  owner.renderer.setRenderTarget(owner.target([colour, glow, ids]))
  owner.renderer.render(new Scene().add(...things), camera)
  owner.renderer.setRenderTarget(null)
  const first = await owner.read(colour)
  const second = await owner.read(glow)
  for (const { geometry } of things) geometry.dispose()
  await owner.destroy()
  return { left: [...first.subarray(0, 4)], right: [...first.subarray(28, 32)], glow: [...second.subarray(0, 4)] }
}
