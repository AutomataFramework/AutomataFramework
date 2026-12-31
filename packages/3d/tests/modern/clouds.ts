import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import type { GpuTexture } from '@automataframework/core/render'
import { memory } from '../lib/render-memory.ts'
import { cloudNoise } from '../../src/clouds/noise.ts'
import { setup } from './sky.ts'

const floor = (bytes: Uint8Array) => bytes.slice(160 * 72 * 4).reduce((sum, value) => sum + value, 0)
async function hash(bytes: Uint8Array) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}
export const gradientSun = (api: Api) =>
  withOwner(api, async (owner) => {
    const cubes: GpuTexture[] = []
    const versions = () => cubes.map((picture) => picture.texture.version).join()
    let cube: GpuTexture
    const { texture } = owner
    owner.texture = (name, description) => {
      const picture = texture(name, description)
      if (description.shape === 'cube') cubes.push(picture)
      if (name === 'sky') cube = picture
      return picture
    }
    async function compare(clouds: 'off' | 'layer' | 'volume') {
      const { settings, look, draw, graph, passes, camera } = setup(owner, 'day', 'gradient', false, clouds)
      look.air = { ...look.air, clouds: { cover: 0.5, base: 40, thickness: 12, density: 0.1, shadow: 0 } }
      async function brightness(x: number) {
        settings.sun.direction = { x, y: 0.25, z: 0 }
        await draw()
        const uploaded = versions()
        await draw()
        if (versions() !== uploaded) throw Error(clouds + ' uploaded an unchanged sky cube')
        // The first cube face looks along +X. Sample a quarter face radius above its centre.
        const size = cube.description.width
        const pixel = await owner.read(cube, { x: size / 2, y: (size * 3) / 8 })
        return pixel[0]!
      }
      const right = await brightness(1)
      const left = await brightness(-1)
      let zenithDeviation
      if (clouds === 'volume') {
        camera.position3D = { x: 5.65, y: 3.32, z: -0.24 }
        look.air = { ...look.air, clouds: { cover: 0.46, base: 40, thickness: 12, density: 0.85, shadow: 0 } }
        await draw()
        // Face 2 looks along +Y. The four central texels of this 64px face surround the pole.
        const start = cube.description.width / 2 - 1
        const target = owner.target([cube])
        const patch = await owner.renderer.readRenderTargetPixelsAsync(target, start, start, 2, 2, 0, 2)
        const ring = [0, 4, 8, 12].map(
          (index) => 0.2126 * patch[index]! + 0.7152 * patch[index + 1]! + 0.0722 * patch[index + 2]!,
        )
        const mean = ring.reduce((sum, value) => sum + value, 0) / ring.length
        zenithDeviation = Math.sqrt(ring.reduce((sum, value) => sum + (value - mean) ** 2, 0) / ring.length)
      }
      graph.destroy()
      return { mode: passes.clouds, right, left, zenithDeviation }
    }
    return [await compare('off'), await compare('layer'), await compare('volume')]
  })

export const capture = (api: Api) =>
  withOwner(api, async (owner) => {
    const shaders = new Map<string, string[]>()
    const { _nodes, _objects } = owner.renderer as unknown as {
      _nodes: { getForCompute(step: unknown): { computeShader: string } }
      _objects: {
        _renderObjects: Set<{
          material: { name: string }
          getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
        }>
      }
    }
    const compute = owner.renderer.compute.bind(owner.renderer)
    let mode = 'off',
      gradientVolume = false
    owner.renderer.compute = (step, ...args) => {
      const result = compute(step, ...args)
      if (!Array.isArray(step) && mode !== 'off' && ['cloud-volume', 'sky-faces'].includes(step.name))
        shaders.set((gradientVolume && step.name === 'sky-faces' ? 'gradient volume' : mode) + ' ' + step.name, [
          _nodes.getForCompute(step).computeShader,
        ])
      return result
    }
    async function picture(
      clouds: 'off' | 'layer' | 'volume',
      quality: 'high' | 'ultra' = 'high',
      sky: 'gradient' | 'scattering' = 'scattering',
      vintage = false,
    ) {
      const { draw, graph, look, passes, camera } = setup(
        owner,
        vintage ? 'vintage-day' : 'day',
        sky,
        false,
        clouds,
        quality,
        vintage,
      )
      mode = passes.clouds
      gradientVolume = sky === 'gradient' && mode === 'volume'
      const deck = { cover: 0.72, base: 40, thickness: 12, density: 0.9, shadow: 0 }
      look.air = { ...look.air, clouds: deck }
      const clear = await draw()
      if (api === 'webgl2' && mode === 'layer' && sky === 'scattering')
        for (const rendered of _objects['_renderObjects'])
          if (rendered.material.name === 'sky-faces') {
            const { vertexShader, fragmentShader } = rendered.getNodeBuilderState()
            shaders.set('layer sky-faces', [vertexShader, fragmentShader])
          }
      const passesDrawn = graph.trace().reduce((sum, row) => sum + row.passes, 0)
      deck.shadow = 1
      const shaded = await draw()
      const sizes = []
      if (clouds === 'volume' && quality === 'high' && sky === 'scattering') {
        for (const [width, height] of [
          [320, 180],
          [180, 320],
          [160, 90],
          [320, 180],
          [180, 320],
          [160, 90],
        ] as const) {
          owner.targets.resize(width, height)
          camera.position3D.x += 0.05
          // oxlint-disable-next-line no-await-in-loop -- advance history on the same graph
          await draw()
          // oxlint-disable-next-line no-await-in-loop -- check the second history buffer after resize
          await draw()
          const size = mode === 'volume' ? owner.targets.get('cloud-volume').description : undefined
          sizes.push({ width, height, quarter: size && [size.width, size.height], memory: memory(owner) })
        }
      }
      graph.destroy()
      return {
        mode,
        passesDrawn,
        hash: await hash(shaded),
        sky: await hash(shaded.slice(0, 160 * 36 * 4)),
        floor: floor(clear),
        shadow: floor(shaded),
        sizes,
      }
    }
    const off = await picture('off')
    const layer = await picture('layer')
    const high = await picture('volume')
    const ultra = await picture('volume', 'ultra')
    const gradient = await picture('off', 'high', 'gradient')
    const plane = await picture('layer', 'high', 'gradient')
    if (api === 'webgpu') await picture('volume', 'high', 'gradient')
    const vintage = await picture('layer', 'high', 'gradient', true)
    const lines = await Promise.all(
      [...shaders].map(async ([name, texts]) => {
        const hashes = await Promise.all(texts.map((text) => hash(new TextEncoder().encode(text))))
        return [api, 'clouds ' + name, hashes.join(' ')].join(' | ')
      }),
    )
    return {
      api: owner.gpu.api,
      noise: await hash(cloudNoise()),
      off,
      layer,
      high,
      ultra,
      gradient,
      plane,
      vintage,
      lines,
    }
  })
