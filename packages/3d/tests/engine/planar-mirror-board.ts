import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  type Vector3D,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { fitLater } from '../../src/appearance/later/passes.ts'
import { camera, clear3D, drawBox, module3D, render } from '../../src/index.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { resolveScene, scene3D } from '../../src/scene.ts'
import glass from '../../presets/materials/glass.json' with { type: 'json' }
import { manifest } from '../lib/blockout/game.ts'
import { picture, width, height } from './courtyard.ts'

const origin = { x: 0, y: 0, z: 0 }
function surface(water: boolean, tinted = false) {
  const material = { material3D: { material: 'water' } }
  const tilt = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }
  return resolveScene(
    scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'gallery',
      objects: [
        {
          id: 'small',
          position3D: { x: -3, y: 0, z: 0 },
          components: { mirror3D: { size2D: [1, 1] }, ...(tinted && material) },
        },
        {
          id: 'large',
          ...(water && { rotation3D: tilt }),
          components: {
            mirror3D: { size2D: [4, water ? 6 : 3], strength: water ? 0.8 : 1 },
            ...((water || tinted) && material),
          },
        },
      ],
    }),
  )
}

function centre(bytes: Uint8Array, expected: Vector3D | { x: number; y: number }) {
  let sumX = 0,
    sumY = 0,
    count = 0
  for (let y = Math.floor(expected.y) - 15; y <= expected.y + 15; y++)
    for (let x = Math.floor(expected.x) - 15; x <= expected.x + 15; x++) {
      const offset = (y * width + x) * 4
      if (
        bytes[offset]! > 110 &&
        bytes[offset]! > bytes[offset + 1]! * 1.6 &&
        bytes[offset]! > bytes[offset + 2]! * 1.6
      ) {
        sumX += x + 0.5
        sumY += y + 0.5
        count++
      }
    }
  return { count, error: Math.hypot(sumX / count - expected.x, sumY / count - expected.y), expected }
}

function redExcess(bytes: Uint8Array, offset: number) {
  return bytes[offset]! - 0.5 * (bytes[offset + 1]! + bytes[offset + 2]!)
}

function roughnessStep(sharp: Uint8Array, rough: Uint8Array, point: { x: number; y: number }) {
  const left = Math.max(0, Math.floor(point.x) - 24)
  const top = Math.max(0, Math.floor(point.y) - 24)
  const right = Math.min(width - 1, Math.floor(point.x) + 24)
  const bottom = Math.min(height - 1, Math.floor(point.y) + 24)
  let minimum = Infinity
  let maximum = -Infinity
  let roughMaxStep = 0
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const offset = (y * width + x) * 4
      const value = redExcess(sharp, offset)
      minimum = Math.min(minimum, value)
      maximum = Math.max(maximum, value)
      if (x === right || y === bottom) continue
      const current = redExcess(rough, offset)
      roughMaxStep = Math.max(
        roughMaxStep,
        Math.abs(redExcess(rough, offset + 4) - current),
        Math.abs(redExcess(rough, offset + width * 4) - current),
      )
    }
  const sharpContrast = maximum - minimum
  return roughMaxStep / sharpContrast + 0
}

export async function board(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const allocations: string[] = []
  // Reading the target set after presentation can rotate history to the next frame.
  const get = owner.targets.get
  const history = new Map<string, ReturnType<typeof get>>()
  owner.targets.get = (name) => {
    const target = get(name)
    if (name === 'ambient' || name === 'resolved') history.set(name, target)
    return target
  }
  let mirror: ReturnType<typeof owner.renderTexture> | undefined
  const allocate = owner.renderTexture
  owner.renderTexture = (name, size) => {
    if (name.startsWith('mirror/')) allocations.push(name + '/' + size.width + 'x' + size.height)
    const target = allocate(name, size)
    if (name === 'mirror/large') mirror = target
    return target
  }
  let water = false,
    parallel = false,
    behind = false
  const marker = () => (water ? { x: 0.35, y: 1.5, z: 0 } : { x: 0.35, y: 0, z: 2 })
  const physical = createLook(modern)
  const game = defineGame({
    modules: [module3D({ looks: [createLook(vintage), physical] })],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          clear3D(renderer, '#152439')
          camera(renderer, {
            position3D: water ? { x: 0, y: 3, z: 6 } : { x: 3, y: 0, z: 6 },
            target3D: origin,
            projection: parallel ? { type: 'orthographic', height: 6 } : { type: 'perspective', fieldOfView: 50 },
          })
          drawBox(renderer, {
            position3D: marker(),
            scale3D: { x: 0.26, y: 0.26, z: 0.26 },
            owner: 1,
            color: '#ff1008',
            shading: 'unlit',
          })
          if (behind)
            drawBox(renderer, {
              position3D: water ? { x: -0.6, y: -0.45, z: 0 } : { x: -0.6, y: 0, z: -0.6 },
              scale3D: { x: 0.6, y: 0.6, z: 0.6 },
              owner: 2,
              color: '#00ff00',
              shading: 'unlit',
            })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  const rows = []
  const film = []
  {
    using renderer = await openRenderer(plan, {
      parent: document.body,
      canvas,
      manifest: {
        ...manifest,
        size: [width, height],
        content: [{ kind: 'material3D', id: 'water', path: 'water.json' }],
      },
      read: async () =>
        new Blob([JSON.stringify({ ...glass, id: 'water', colour: '#124062', linearColour: [0.07, 0.25, 0.38] })]),
    })
    using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    const stage = renderer.shared(render)
    stage.limitPixelRatio(1)
    let time = 0
    const draw = () => drawFrame(simulation, renderer, (time += 16))
    const capture = () => {
      draw()
      draw()
      return stage.readScreen3D()
    }
    const views = () =>
      stage
        .trace3D()
        .filter((row) => row.node.startsWith('mirror/') && row.node.endsWith('/forward'))
        .map((row) => row.node)
    async function check(lighting: 'physical' | 'retro' | 'painted', mode: string) {
      water = mode === 'water'
      parallel = mode === 'orthographic'
      behind = false
      const preset = lighting === 'physical' ? modern : vintage
      const passes = structuredClone(preset.passes)
      for (const tier of ['medium', 'high', 'ultra'] as const)
        Object.assign(passes[tier], {
          antiAliasing: 'off',
          ambientOcclusion: 'off',
          contactShadows: 0,
          sunShadow: 'off',
          localShadows: 0,
          bloom: 0,
          refraction: false,
          exposure: 'off',
          post: 'screen',
          hdr: false,
          resolutionScale: 1,
          pixelRatio: 1,
        })
      stage.looks!.setQuality('high')
      stage.setLook({ ...preset, lighting, gridLines: 0, edges: false, passes })
      const scene = surface(water)
      Object.assign(stage, { scene: undefined })
      allocations.length = 0
      const absent = await capture()
      Object.assign(stage, { scene })
      const off = await capture()
      const baseline = off.every((byte, index) => byte === absent[index])
      const disabled = [...allocations]
      for (const tier of ['high', 'ultra'] as const) Object.assign(passes[tier], { reflections: 'planar', views: 2 })
      stage.setLook({ passes })
      Object.assign(stage, { scene: undefined })
      const empty = await capture()
      const noMirror = !allocations.length && empty.every((byte, index) => byte === absent[index])
      Object.assign(stage, { scene })
      const bytes = await capture()
      const high = views()
      const point = marker()
      const direct = centre(bytes, stage.project3D(point))
      const reflected = centre(bytes, stage.project3D({ ...point, z: -point.z, y: -point.y }))
      behind = true
      const blocked = await capture()
      let changes = 0
      for (let i = 0; i < bytes.length; i += 4)
        if (bytes[i] !== blocked[i] || bytes[i + 1] !== blocked[i + 1] || bytes[i + 2] !== blocked[i + 2]) changes++
      behind = false
      const finish = scene.objects[1]!.components!.mirror3D as { strength: number; roughness: number }
      const difference = (image: Uint8Array) => image.reduce((sum, value, i) => sum + Number(value !== bytes[i]), 0)
      const strength = finish.strength
      finish.strength = 0.5
      const weaker = difference(await capture())
      finish.strength = strength
      finish.roughness = 1
      const roughBytes = await capture()
      finish.roughness = 0
      const blurred = difference(roughBytes)
      const roughStep = roughnessStep(bytes, roughBytes, reflected.expected)
      stage.looks!.setQuality('ultra')
      draw()
      const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
      return {
        lighting,
        mode,
        baseline,
        noMirror,
        weaker,
        blurred,
        roughStep,
        disabled,
        high,
        ultra: views(),
        allocations: [...allocations],
        direct,
        reflected,
        changes,
        presented,
        png: picture(bytes).png,
      }
    }
    for (const lighting of ['physical', 'retro', 'painted'] as const)
      for (const mode of ['perspective', 'orthographic', 'water'])
        // oxlint-disable-next-line no-await-in-loop -- Each shot owns the same canvas until readback.
        rows.push(await check(lighting, mode))
    async function modernHigh(mode: string) {
      water = parallel = behind = false
      stage.looks!.setQuality('high')
      stage.setLook('modern')
      const passes = structuredClone(modern.passes)
      Object.assign(passes.high, { reflections: 'planar', views: 1 })
      stage.setLook({ ...modern, passes })
      const scene = surface(false, true)
      const finishes = scene.objects.map(({ components }) => components!.mirror3D as { strength: number })
      for (const finish of finishes) finish.strength = 0
      Object.assign(stage, { scene: undefined })
      draw()
      const original = owner.targets.get('depth')
      Object.assign(stage, { scene })
      draw()
      const unchanged = original === owner.targets.get('depth')
      const point = stage.project3D({ ...marker(), z: -2 })
      const x = Math.floor(point.x / 2),
        y = Math.floor(point.y / 2)
      const buffers = async () => {
        if (owner.targets.get('colour').description.format !== 'rgba16float') return {}
        const sample = async (name: string, scale: number) =>
          Array.from(await owner.read(history.get(name)!, { x: x * scale, y: y * scale }))
        return { ambient: await sample('ambient', 1), temporal: await sample('resolved', 2) }
      }
      const baseline = await buffers()
      history.clear()
      for (const finish of finishes) finish.strength = 1
      draw()
      const first = await stage.readScreen3D()
      const tint = (image: Uint8Array, position: Vector3D) => {
        const projected = stage.project3D(position)
        const offset = (Math.floor(projected.y) * width + Math.floor(projected.x)) * 4
        return Array.from(image.slice(offset, offset + 4))
      }
      const pictureBytes = await owner.read(mirror!.texture)
      draw()
      const bytes = await stage.readScreen3D()
      const offset = (y * mirror!.width + mirror!.width - 1 - x) * 4
      const source = Array.from(pictureBytes.slice(offset, offset + 3))
      const pixel = (y * 2 * width + x * 2) * 4
      const reflected = Array.from(bytes.slice(pixel, pixel + 3))
      const trace = stage
        .trace3D()
        .filter((row) => !row.skipped)
        .map((row) => row.node)
      const depth = (await stage.readTargets()).depth[pixel / 4]! + 0
      const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
      return {
        mode,
        presented,
        unchanged,
        baseline,
        active: await buffers(),
        alpha: bytes[pixel + 3]! + 0,
        first: tint(first, origin),
        overflow: tint(bytes, { ...origin, x: -3 }),
        direct: tint(bytes, marker()),
        source,
        reflected,
        depth,
        trace,
        format: owner.targets.get('colour').description.format,
        png: picture(bytes).png,
      }
    }
    film.push(await modernHigh('modern-high'))
    if (api === 'webgl2') {
      // The default physical preset lowers WebGL2 to Low. Also exercise the float-capable film path.
      const definition = definitionOf(physical)!
      const original = definition.fit
      try {
        definition.fit = fitLater
        film.push(await modernHigh('modern-high-hdr'))
      } finally {
        definition.fit = original
      }
    }
  }
  await owner.destroy()
  return { api: owner.gpu.api, rows, film, bytes: owner.bytes() }
}
