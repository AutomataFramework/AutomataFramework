import { slab3D } from '../vintage/hall.ts'
import type { PassSettings } from '../../src/appearance/types.ts'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { room } from './painted-board.ts'

const width = 640,
  height = 360
const shot = { position3D: { x: 0, y: 3.1, z: 6 }, target3D: { x: 0, y: 0.7, z: 0 } }
const basin = { bounds: [-1.85, -1.15, 1.85, 2.7] as [number, number, number, number], height: 0.15, depth: 0.4 }

async function image(pixels: Uint8Array, previous?: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0)
  let darkened = 0,
    changed = 0,
    clipped = 0,
    alpha = 255
  for (let i = 0; i < pixels.length; i += 4) {
    alpha = Math.min(alpha, pixels[i + 3]!)
    if (!previous) continue
    const difference = [0, 1, 2].map((offset) => previous[i + offset]! - pixels[i + offset]!)
    if (difference[0]! + difference[1]! + difference[2]! > 18) darkened++
    if (difference.some((value) => Math.abs(value) > 6)) {
      changed++
      const sum = pixels[i]! + pixels[i + 1]! + pixels[i + 2]!
      if (sum === 0 || sum === 765) clipped++
    }
  }
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(pixels))
  return {
    width,
    height,
    alpha,
    clipped,
    darkened,
    changed,
    png: canvas.toDataURL().split(',')[1]!,
    presented: Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join(''),
  }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { built, lamps } = room('dusk-exterior', false)
    // The original opaque lanterns would stand between each lamp and the wall.
    const meshes = built.meshes.filter(
      ({ positions, material }) =>
        !(['brass', 'glow', 'iron'].includes(material ?? '') && Math.abs(positions[2]! + 1.14) < 0.3),
    )
    for (const lamp of lamps) {
      const { x, y } = lamp.position3D
      const z = -1.14
      Object.assign(lamp, {
        shadow: true,
        range: 5,
        power: { ...lamp.power, physical: 24000 },
        position3D: { x, y, z },
      })
      const next = built.meshes.length + meshes.length
      meshes.push(slab3D(x - 0.06, 0, z - 0.06, 0.12, 1.35, 0.12, 'brass', next))
      meshes.push(slab3D(x - 0.07, 1.35, z - 0.07, 0.14, 0.14, 0.14, 'glow', next + 1))
      meshes.push(slab3D(Math.sign(x) * 1.6 - 0.25, 0, 0, 0.5, 1.45, 0.5, 'slate', next + 2))
    }
    built.meshes = meshes
    const graph = graphView(owner, [], () => 0)
    const options = {
      lamps,
      time: () => 0,
      sun: { direction3D: { x: -0.65, y: 0.8, z: -0.45 }, colour: [1, 0.94, 0.83] as const, strength: 0.4 },
    }
    const grid = createLook(vintage, { ...options, water: basin }),
      studio = createLook(modern, options)
    const state = await definitionOf(grid)!.load(owner, graph.controls, built)
    await definitionOf(studio)!.load(owner, graph.controls, built)
    const selection = selectLook3D(
      [grid, studio],
      new Map([
        [grid, state],
        [studio, state],
      ]),
      'vintage',
      undefined,
      owner.gpu,
    )
    const problems: string[] = []
    owner.renderer.domElement.addEventListener('automata-device-lost', () => problems.push('device lost'))
    const device = (owner.renderer.backend as unknown as { device?: GPUDevice }).device
    device?.addEventListener('uncapturederror', (event) => problems.push(event.error.message))

    const allocated = new Set<string>()
    const { add, destroy } = owner.targets
    owner.targets.add = (name, description) => {
      allocated.add(name)
      add(name, description)
    }
    owner.targets.destroy = () => {
      allocated.clear()
      destroy()
    }
    const build = state.nodes
    let written = new Set<string>()
    state.nodes = (...args) => {
      const nodes = build(...args)
      written = new Set(nodes.flatMap((node) => node.writes))
      return nodes
    }
    graph.sync(selection, 'medium')
    const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
    const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
    const results: Awaited<ReturnType<typeof capture>>[] = []

    type Shading = 'retro' | 'painted' | 'physical'
    const frames = new Map<string, Uint8Array>()
    function region(current: string, reference: string, x: number, y: number, across: number, down: number) {
      const after = frames.get(current)!
      const before = frames.get(reference)!
      let lit = 0,
        original = 0,
        darkened = 0,
        maxLoss = 0
      for (let row = y; row < y + down; row++)
        for (let column = x; column < x + across; column++) {
          const i = (row * width + column) * 4
          const brightness = (pixels: Uint8Array) => pixels[i]! + pixels[i + 1]! + pixels[i + 2]!
          const loss = brightness(before) - brightness(after)
          lit += brightness(after)
          original += brightness(before)
          maxLoss = Math.max(maxLoss, loss)
          if (loss > 18) darkened++
        }
      return { ratio: lit / original, darkened, maxLoss }
    }
    async function capture(lighting: Shading, name: string, changes: Partial<PassSettings>, reference?: string) {
      const preset = lighting === 'physical' ? modern : vintage
      const medium = { ...preset.passes.medium, ...changes }
      selection.setLook3D({
        ...preset,
        lighting,
        gridLines: 0,
        atmosphere: lighting === 'retro' ? 'vintage-night' : preset.atmosphere,
        painted: { vertexLamps: false, lampFalloff: 1.5 },
        passes: { ...preset.passes, medium },
        toneMap: medium.post === 'film' ? 'ACES' : 'none',
      })
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      const pixels = await graph.readScreen()
      const key = lighting + '-' + name
      frames.set(key, pixels.slice())
      if (changes.refraction && changes.hdr) {
        const bytes = await owner.read(owner.targets.get('water'))
        const words = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
        if (words.some((word) => (word & 0x7c00) === 0x7c00)) problems.push(key + ' non-finite water')
      }
      if (api === 'webgl2') {
        const gl = owner.renderer.getContext() as unknown as WebGL2RenderingContext
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) problems.push(key + ' context error')
      }
      return {
        key,
        ...(await image(pixels, reference ? frames.get(lighting + '-' + reference) : undefined)),
        nodes: graph
          .trace()
          .filter((row) => !row.skipped)
          .map((row) => row.node),
        orphaned: [...allocated].filter((target) => !written.has(target)),
      }
    }
    async function series(lighting: Shading) {
      const take = async (name: string, changes: Partial<PassSettings>, reference?: string) => {
        results.push(await capture(lighting, name, changes, reference))
      }
      await take('off', { sunShadow: 'off' })
      await take('map', { sunShadow: 'map' }, 'off')
      await take('cascades', { sunShadow: 'cascades' }, 'off')
      if (lighting === 'physical') {
        await take('map-local', { sunShadow: 'map', localShadows: 2 }, 'map')
        return
      }
      await take('local', { sunShadow: 'cascades', localShadows: 2 }, 'cascades')
      await take('lamp-only', { sunShadow: 'off', localShadows: 2 }, 'off')
      async function water(post: 'screen' | 'film') {
        const base = { post, hdr: post === 'film', refraction: false, caustics: true, waves: 4 }
        await take(post + '-dry', base)
        await take(post + '-water', { ...base, refraction: true }, post + '-dry')
        await take(post + '-restored', base, post + '-dry')
      }
      await water('screen')
      await water('film')
    }
    try {
      graph.controls.resize(width, height)
      await series('retro')
      await series('physical')
      await series('painted')
    } finally {
      graph.controls.close()
    }
    const pillars = ['retro-lamp-only', 'painted-lamp-only', 'physical-map-local'].flatMap((key) => {
      const reference = key.startsWith('physical') ? 'physical-map' : key.replace('lamp-only', 'off')
      return [230, 345].map((x) => region(key, reference, x, 234, 65, 20).darkened)
    })
    const walls = ['retro', 'painted'].flatMap((lighting) =>
      [170, 205, 415, 450].map((x) => region(lighting + '-lamp-only', lighting + '-off', x, 112, 20, 17).ratio),
    )
    // Sample inside tiles and the left column, away from mortar and real shadow boundaries.
    const litSurfaces = [
      region('retro-cascades', 'retro-map', 465, 282, 35, 30),
      region('retro-cascades', 'retro-map', 601, 326, 32, 30),
      region('painted-cascades', 'painted-map', 375, 205, 19, 20),
      region('retro-lamp-only', 'retro-off', 110, 40, 20, 50),
      region('retro-local', 'retro-cascades', 110, 40, 20, 50),
    ]
    return { api: owner.gpu.api, problems, results, remaining: [...allocated], pillars, walls, litSurfaces }
  })
