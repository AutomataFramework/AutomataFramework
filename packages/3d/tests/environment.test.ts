import { expect, test, spyOn } from 'bun:test'
import { createAssetServer } from '@automataframework/core'
import { openRenderOwner, type RenderOwner } from '@automataframework/core/render'
import { WebGPURenderer, DataUtils, PMREMGenerator, CubeRenderTarget, NearestFilter } from 'three/webgpu'
import { addEnvironmentLoaders, filterEnvironment, type EnvironmentMap } from '../src/index.ts'
import { environmentLight } from '../src/environment/filter.ts'
import { pictures } from '../src/environment/loaders.ts'
import { atmosphere, atmospherePresets, blendAtmosphere } from '../src/look/appearance-settings.ts'
import { selectLook3D } from '../src/stage/pipeline-select/select.ts'
import { createLook, vintage } from '../src/look.ts'
import { hdr, exr } from './engine/panoramas.ts'

function server() {
  const assets = createAssetServer({ read: async (path) => (path.endsWith('.hdr') ? hdr() : exr()) })
  addEnvironmentLoaders(assets)
  return assets
}

test('float pictures decode linear values and release exactly once', async () => {
  const assets = server()
  for (const [id, expected] of [
    ['sky.hdr', [2, 0, 0, 1, 0, 0, 4, 1]],
    ['sky.exr', [0, 2, 0.25, 1, 0.5, 4, 0, 1]],
  ] as const) {
    const handle = assets.load<EnvironmentMap>(id)
    // oxlint-disable-next-line no-await-in-loop -- Release each format before the next.
    const map = await assets.ready(handle)
    expect([map.width, map.height]).toEqual([2, 1])
    expect(Array.from(map.texture.image.data as Uint16Array, DataUtils.fromHalfFloat)).toEqual([...expected])
    let disposed = 0
    map.texture.addEventListener('dispose', () => disposed++)
    assets.release(handle)
    expect(disposed).toBe(1)
  }
  assets.destroy()
})

test('cancelling a pending read aborts it and releases a decoded picture caught in transit', async () => {
  const assets = server()
  const first = assets.load('early.hdr')
  const early = assets.ready(first)
  assets.release(first)
  await expect(early).rejects.toMatchObject({ name: 'AbortError' })
  const add = assets.add
  let disposed = 0
  assets.add = (loader) =>
    add({
      ...loader,
      async read(bytes, context) {
        const map = (await loader.read(bytes, context)) as EnvironmentMap
        map.texture.addEventListener('dispose', () => disposed++)
        assets.destroy()
        expect(context.signal.aborted).toBe(true)
        return map
      },
    })
  addEnvironmentLoaders(assets)
  await expect(assets.ready(assets.load('late.exr'))).rejects.toMatchObject({ name: 'AbortError' })
  expect(disposed).toBe(1)
})

test('matching panoramas blend strength and take the short turn with either loaded endpoint', async () => {
  const assets = server()
  const map = await assets.ready(assets.load<EnvironmentMap>('a.hdr'))
  const day = atmospherePresets.day!
  const from = { ...day, environment: { map: 'a.hdr', turn: 350 } }
  const to = { ...day, environment: { map: 'a.hdr', strength: 3, turn: 10 } }
  pictures.set(from.environment, map)
  const middle = blendAtmosphere(from, to, 0.5).environment!
  expect(middle).toEqual({ map: 'a.hdr', strength: 2, turn: 0 })
  expect(pictures.get(middle)).toBe(map)
  const reverse = blendAtmosphere(to, from, 0.75).environment!
  expect(reverse.turn).toBe(355)
  expect(pictures.get(reverse)).toBe(map)
  assets.destroy()
})

test('absent and different panoramas switch at halfway without losing identity', () => {
  const day = atmospherePresets.day!
  const a = { ...day, environment: { map: 'a.hdr' } }
  const b = { ...day, environment: { map: 'b.exr' } }
  for (const [from, to] of [
    [a, day],
    [day, a],
    [a, b],
  ] as const) {
    expect(blendAtmosphere(from, to, 0.49).environment).toBe(from.environment)
    expect(blendAtmosphere(from, to, 0.5).environment).toBe(to.environment)
  }
})

test('the active map filters once per owner and disposes on swap and release', async () => {
  const assets = server()
  const a = await assets.ready(assets.load<EnvironmentMap>('a.hdr'))
  const handle = assets.load<EnvironmentMap>('b.exr')
  const b = await assets.ready(handle)
  const init = spyOn(WebGPURenderer.prototype, 'init').mockImplementation(async function (this: WebGPURenderer) {
    return Object.assign(this, { _nodes: { getForRender() {} } })
  })
  const dispose = spyOn(WebGPURenderer.prototype, 'dispose').mockResolvedValue(undefined)
  const context = spyOn(WebGPURenderer.prototype, 'getContext').mockReturnValue({
    getParameter: () => 0,
    getSupportedExtensions: () => ['EXT_color_buffer_float'],
    getExtension: () => null,
  })
  let disposed = 0
  const filter = spyOn(PMREMGenerator.prototype, 'fromEquirectangular').mockImplementation(() => {
    const target = new CubeRenderTarget(256)
    target.texture.mipmaps.length = 6
    target.addEventListener('dispose', () => disposed++)
    return target
  })
  try {
    const owner = await openRenderOwner({} as HTMLCanvasElement, { api: 'webgl2' })
    const baseline = owner.bytes().textures
    const first = filterEnvironment(owner, a)
    expect(owner.bytes().textures - baseline).toBe(4_193_280)
    expect(first.manual).toBe(true)
    expect(first.picture.texture.magFilter).toBe(NearestFilter)
    for (let frame = 0; frame < 8; frame++) expect(filterEnvironment(owner, a)).toBe(first)
    expect(filter).toHaveBeenCalledTimes(1)
    const second = filterEnvironment(owner, b)
    expect(disposed).toBe(1)
    expect(filterEnvironment(owner, b)).toBe(second)
    expect(filter).toHaveBeenCalledTimes(2)
    const physical = environmentLight(owner)
    const retro = environmentLight(owner)
    const sky = { map: 'b.exr' }
    const sunset = { map: 'a.hdr' }
    pictures.set(sky, b)
    pictures.set(sunset, a)
    const original = physical(sky)
    expect(retro(sky)).toBeDefined()
    expect(filter).toHaveBeenCalledTimes(2)
    retro(sunset)
    const restored = physical(sky)
    expect(restored).not.toBe(original)
    expect(physical(sky)).toBe(restored)
    expect(filter).toHaveBeenCalledTimes(4)
    second.destroy()
    expect(disposed).toBe(3)
    assets.release(handle)
    expect(owner.bytes().textures).toBe(baseline)
    expect(disposed).toBe(4)
    const last = filterEnvironment(owner, a)
    expect(a.texture.hasEventListener('dispose', last.destroy)).toBe(true)
    await owner.destroy()
    expect(owner.bytes().textures).toBe(baseline)
    expect(a.texture.hasEventListener('dispose', last.destroy)).toBe(false)
    expect(disposed).toBe(5)
    assets.destroy()
    expect(disposed).toBe(5)
  } finally {
    filter.mockRestore()
    init.mockRestore()
    dispose.mockRestore()
    context.mockRestore()
  }
})

test('without float targets the panorama stores tone-compressed linear bytes', async () => {
  const assets = server()
  const map = await assets.ready(assets.load<EnvironmentMap>('a.hdr'))
  let pixels: Uint8Array | undefined
  const owner = {
    gpu: { api: 'webgl2', features: new Set() },
    texture: (_name: string, description: object) => ({
      description,
      write(data: Uint8Array) {
        pixels = data
      },
      destroy() {},
    }),
  } as unknown as RenderOwner
  const result = filterEnvironment(owner, map)
  const look = createLook(vintage)
  const state = { nodes: look.nodes, configure() {} }
  const air = { ...atmospherePresets.day!, environment: { map: 'a.hdr' } }
  const files = { looks: new Map(), atmospheres: new Map([[air.id, air]]) }
  const selection = selectLook3D([look], new Map([[look, state]]), look.name, files, owner.gpu)
  selection.setLook3D({ atmosphere: air.id })
  expect(selection.lowered()).toContainEqual({
    pass: 'environment',
    from: 'rgba16float',
    to: 'rgba8unorm',
    reason: 'environment lowered',
  })
  expect(result.lowered).toBe(true)
  expect(result.picture.description.format).toBe('rgba8unorm')
  expect(pixels).toEqual(new Uint8Array([170, 0, 0, 255, 0, 0, 204, 255]))
  assets.destroy()
})

test('all eleven presets omit the map and authored environments enforce bounds', () => {
  expect(Object.keys(atmospherePresets)).toHaveLength(11)
  for (const preset of Object.values(atmospherePresets)) {
    expect(atmosphere.schema.parse(preset)).toEqual(preset)
    expect(preset).not.toHaveProperty('environment')
  }
  const day = atmospherePresets.day
  const parse = (values: object) =>
    atmosphere.schema.safeParse({ ...day, environment: { map: 'light/sky.hdr', ...values } })
  expect(parse({}).data?.environment).toEqual({ map: 'light/sky.hdr', strength: 1, turn: 0 })
  for (const strength of [0, 16]) for (const turn of [0, 360]) expect(parse({ strength, turn }).success).toBe(true)
  for (const invalid of [
    { strength: -1 },
    { strength: 16.1 },
    { turn: -1 },
    { turn: 361 },
    { map: '../test.exr' },
    { extra: 1 },
  ])
    expect(parse(invalid).success).toBe(false)
})
