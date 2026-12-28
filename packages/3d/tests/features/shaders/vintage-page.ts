import { surfaceWeather } from '../../../src/look/weather/uniforms.ts'
import { vintageLightLength, vintageLightRows } from '../../../src/shaders/vintage/light/layout.ts'
import { Fn, screenCoordinate, float, uint, vec2, vec3, vec4 } from 'three/tsl'
import { drawGraphScreen } from '../render-graph/reference.ts'
import { renderView3D } from '../../../src/render-graph/execution/graph.ts'
import { frame } from '../render-graph/frame.ts'
import { Mesh, Scene } from 'three/webgpu'
import {
  programGeometry,
  setInputs,
  type RenderOwner,
  type GpuTexture,
  type ShaderSource,
  screenPass,
  targetWriter,
} from '@automataframework/core/render'
import { screenFinish } from '../../../src/shaders/screen/outline.ts'
import { filmOffset, filmLength } from '../../../src/shaders/modern/frame/layout.ts'
import { vintageScreen } from '../../../src/shaders/vintage/screen/screen.ts'
import { width, height, pixels, sky, horizon, modes } from './vintage-screen.ts'
import { drawScreen, evaluate, withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { clothOffset } from '../../../src/shaders/shared/cloth.ts'
import { splatEllipse } from '../../../src/shaders/splat/splat.ts'
import { filteredCoverage, filteredRadius, keepSplat } from '../../../src/shaders/splat/footprint.ts'
import { barkGrain, figureAmbient } from '../../../src/shaders/vintage/figures/figure.ts'
import { blocked, sheltered } from '../../../src/shaders/vintage/light/environment.ts'
import {
  illuminate,
  contactWeight,
  lampLight,
  shadowDepth,
  visibility,
  vintageGrade,
} from '../../../src/shaders/vintage/light/light.ts'
import { lightingInputs, litInputs, rows, type Triple } from '../../../src/shaders/vintage/light/inputs.ts'
import { rainPosition, rainOpacity } from '../../../src/shaders/vintage/scene/rain.ts'
import { skyLight, vintageScene, vintageDecal } from '../../../src/shaders/vintage/scene/scene.ts'
import { finishSurface } from '../../../src/shaders/vintage/scene/finish.ts'
import { glassSurface } from '../../../src/shaders/surface/glass.ts'
import { puddleMask, skyReflection } from '../../../src/shaders/surface/puddles.ts'
import { bandLimit, hashCell, noiseAt } from '../../../src/shaders/surface/band-limit.ts'
import { bumpNormal } from '../../../src/shaders/surface/bump.ts'
import { wornColour } from '../../../src/shaders/surface/tint.ts'
import { materialCases } from './vintage-material.ts'
import { lightCases, figureCases, environmentCases, environment, probes } from './vintage-reference.ts'

const channels = (colour: Triple) => [colour.x, colour.y, colour.z]
export const materials = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(owner, 'materials', materialCases, 10, (given) => {
      const point = given(0),
        uv = point.xy,
        pixel = point.z,
        wear = point.w
      const relief = bumpNormal((at) => noiseAt(at.mul(11)), 0.18)
      const normal = relief(vec3(0, 1, 0), vec3(1, 0, 0), uv, pixel, float(0.52)).toVar()
      const worn = wornColour(vec3(0.7, 0.5, 0.2), uv, pixel, wear).toVar()
      return [
        hashCell(uv.floor()),
        noiseAt(uv),
        bandLimit(pixel, 0.18),
        puddleMask(uv, pixel, float(1), vec4(1, 0, 0, 0), float(1)),
        ...channels(normal),
        ...channels(worn),
      ]
    }),
  )
export const lights = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(owner, 'vintage lights', lightCases, 17, (given) => {
      const first = given(0),
        world = first.xyz,
        second = given(1),
        light = second.xyz
      const ambient = skyLight(light, vec3(0.7, 0.8, 0.9)).toVar()
      const haze = vec4(0.72, 0.85, 0.98, 0.17)
      const grade = vintageGrade(light, world, vec3(0), haze, first.w).toVar()
      const reflection = skyReflection(world, haze.xyz, light).toVar()
      const window = glassSurface(light, reflection, vec3(0.04, 0.01, 0.03), world.xy, second.w, float(0.68)).toVar()
      const cone = first.w.greaterThan(0).select(vec4(0, -2.8, 0, 0.4), vec4(0))
      return [
        lampLight(world, float(3), cone, vec3(0, 1, 0), float(0.63)),
        shadowDepth(first.x, second.w),
        contactWeight(world, vec4(0, 0, 0, 1), vec4(0.5, 0.4, 0, 0)),
        ...channels(ambient.rgb),
        ambient.a,
        ...channels(grade),
        ...channels(reflection),
        ...channels(window.rgb),
        window.a,
      ]
    }),
  )
export const figures = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(
      owner,
      'vintage figures',
      figureCases,
      19,
      (given, input) => {
        const seed = given(0),
          eye = given(1),
          settings = given(2)
        const tip = settings.w
        const drop = rainPosition(seed, eye, tip).toVar()
        const bark = barkGrain(seed.xyz, eye.xyz).toVar()
        const probe = rows(input, 'probes')
        const offset = clothOffset(probe, vec4(2, 3, 5, 7), seed).toVar()
        const ambient = figureAmbient(probe, eye.xyz).toVar()
        const radius = filteredRadius(seed.xy, seed.zw, settings).toVar()
        const ellipse = splatEllipse(vec2(0), seed.xy.mul(radius), seed.zw.mul(radius), float(1), settings.yz).toVar()
        return [
          ...channels(drop),
          rainOpacity(tip, eye.w),
          ...channels(bark),
          ...channels(offset),
          ...channels(ambient),
          radius,
          ...channels(ellipse.xyz),
          filteredCoverage(eye.xy, seed.x),
          keepSplat(uint(seed.w.mul(100)), seed.y).select(1, 0),
        ]
      },
      { probes },
    ),
  )
export const obstacles = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(
      owner,
      'obstacles',
      environmentCases,
      2,
      (given, input) => {
        const read = rows(input, 'environment'),
          origin = given(0)
        return [
          sheltered(read, origin.w, origin.xyz).select(1, 0),
          blocked(read, origin.w, origin.xyz, given(1).xyz).select(1, 0),
        ]
      },
      { environment },
    ),
  )

const finishes: ShaderSource = {
  name: 'lit finishes',
  features: [],
  parameters: [],
  inputs: litInputs,
  build({ input }) {
    const data = lightingInputs(input)
    return {
      colour: Fn(() => {
        const world = vec3(0),
          normal = vec3(0, 1, 0)
        const light = illuminate(data, world, normal, vec3(0.08, 0.12, 0.16), float(0.7))
        const pane = screenCoordinate.x.lessThan(1)
        return finishSurface(data, light, world, normal, vec2(0), pane.select(0.32, 0), pane.select(0, 1), normal)
      })(),
    }
  },
}
async function drawSurface(owner: RenderOwner, shadow: GpuTexture, source: ShaderSource) {
  const draw = new Float32Array(96)
  draw.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  draw.set([1, 1, 1, 0.8, 0, 0, 0, 1, 1, 1, 1, 0], 16)
  draw.set([0, 0, 2, 0.3], 72)
  const lamps = new Float32Array(vintageLightLength * 4)
  lamps[vintageLightRows.sunTintAmbient.w] = 1
  const picture = owner.texture('pigment', { width: 1, height: 2, format: 'rgba8unorm', use: ['read'] })
  picture.write(new Uint8Array([160, 100, 80, 255, 40, 80, 120, 128]))
  const details = owner.texture('details', { width: 3, height: 2, format: 'rgba32float', use: ['read'] })
  details.write(Float32Array.from(Array.from({ length: 3 }, () => [1, 0, 0, 0, 10, 0.3, 0, 0]).flat()))
  const geometry = programGeometry('mesh', {
    normal: [0, 0, 1, 0, 0, 1, 0, 0, 1],
    tint: [1, 0, 0, 1, 0, 0, 1, 0, 0],
    coordinates: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25],
  })
  const mesh = new Mesh(geometry, owner.programs.program(source).material)
  mesh.frustumCulled = false
  setInputs(mesh, {
    draw,
    lights: lamps,
    picture,
    shadow,
    environment: picture,
    ...(source === vintageScene && { details, bumps: picture, roughnessMap: picture }),
  })
  const target = owner.renderTexture('surface', { width: 1, height: 1, colour: 'rgba8unorm', depth: true })
  renderView3D(owner, target, {
    frame: frame(1, 1),
    pass: { name: 'scene', scene: new Scene().add(mesh), clear: [0, 0, 0, 0] },
  })
  const bytes = await target.read()
  target.destroy()
  geometry.dispose()
  return [...bytes]
}
const film = (sharpen: number) => [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, -1, 0, sharpen, 0]
export const screens = (api: Api) =>
  withOwner(api, async (owner) => {
    surfaceWeather(owner)()
    const image = (name: string, bytes: number[]) => {
      const made = owner.texture(name, { width, height, format: 'rgba8unorm', use: ['read'] })
      made.write(Uint8Array.from(bytes))
      return made
    }
    const picture = owner.texture('picture', {
      width,
      height,
      format: 'rgba8unorm',
      use: ['read', 'target'],
      filter: 'linear',
    })
    const owners = owner.texture('owner', { width, height, format: 'rgba8unorm', use: ['read', 'target'] })
    const depth = owner.texture('depth', { width, height, format: 'depth24plus', use: ['read', 'target'] })
    const screen = screenPass(owner.renderer)
    screen.draw(owner.programs.program(targetWriter), owner.target([picture, owners], depth), {
      colour: image(
        'source',
        pixels.flatMap((p) => p.colour),
      ),
      owner: image(
        'labels',
        pixels.flatMap((p) => [p.owner & 255, p.owner >> 8, 0, 255]),
      ),
      depth: image(
        'range',
        pixels.flatMap((p) => {
          const z = Math.round(p.depth * 0xffffff)
          return [z & 255, (z >> 8) & 255, z >> 16, 255]
        }),
      ),
    })
    const finished = owner.texture('finished', {
      width,
      height,
      format: 'rgba8unorm',
      use: ['read', 'target'],
      filter: 'linear',
    })
    const projection = new Float32Array(filmLength * 4)
    projection.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1], filmOffset.projection)
    screen.draw(owner.programs.program(screenFinish, { features: ['EDGES'] }), owner.target([finished]), {
      image: picture,
      owners,
      depth,
      film: projection,
    })
    screen.destroy()
    const results = []
    for (const { scale, bloom, edges, sharpen = 0 } of modes) {
      const size = { width: width * scale, height: height * scale }
      const settings = [0, 0, bloom, 0, ...sky, 0, ...horizon, 0, size.width, size.height, 0, 1]
      // oxlint-disable-next-line no-await-in-loop -- draws share the render target bindings
      const bytes = await drawGraphScreen(owner, vintageScreen, size, {
        inputs: { picture: edges ? finished : picture, owners, settings, film: film(sharpen) },
      })
      results.push([...bytes])
    }
    const padded = owner.texture('padded', { width, height, format: 'rgba8unorm', use: ['read'], filter: 'linear' })
    padded.write(
      Uint8Array.from(
        pixels.flatMap((_, i) => {
          const value = i % width < 2 && i < 2 * width ? 96 : 255
          return [value, value, value, 0]
        }),
      ),
    )
    const sharpened = await drawGraphScreen(
      owner,
      vintageScreen,
      { width: 4, height: 4 },
      {
        choice: { features: ['LINE_DISTANCE'], parameters: {} },
        inputs: {
          picture: padded,
          owners,
          settings: [2, 0, 0, 2, ...sky, 0, ...horizon, 0, 4, 4, 0, 1],
          film: film(0.7),
        },
      },
    )
    const draw = new Float32Array(24 * 4),
      lamps = new Float32Array(vintageLightLength * 4)
    draw.set([0, 0, 0, 0.68], 16)
    draw.set([1, 1, 1, 1], 24)
    draw.set([...sky, 0], 32)
    draw.set([0, 2, 0, 0.3, ...horizon, 0], 72)
    lamps.set([0, 1, 0, 2, 0.6, 0.4, 0.3, 0.9])
    lamps.set([0, 1, 0, 0.17, 0.8, 0.7, 0.6, 1.4, 0, 0, 0, 1, 0.2, 0, 0, 0], vintageLightRows.sunDirectionStrength.x)
    const samples = await drawScreen(
      owner,
      finishes,
      { width: 2, height: 1 },
      { inputs: { draw, lights: lamps, shadow: depth, environment: picture } },
    )
    // Keep all nine taps in shadow and move through the far plane's fade band.
    lamps[vintageLightRows.sunProjection.x + 10] = 1
    const edge = await drawScreen(
      owner,
      {
        ...finishes,
        name: 'shadow edge',
        build({ input }) {
          const z = screenCoordinate.x.sub(0.5).mul(0.029).add(0.88)
          return { colour: vec4(visibility(lightingInputs(input), vec3(0, 0, z), float(1))) }
        },
      },
      { width: 6, height: 1 },
      { inputs: { draw, lights: lamps, shadow: depth, environment: picture } },
    )
    return {
      results,
      sharpened: [...sharpened],
      edge: Array.from(edge).filter((_, index) => index % 4 === 0),
      samples: [...samples],
      scene: await drawSurface(owner, depth, vintageScene),
      decal: await drawSurface(owner, depth, vintageDecal),
    }
  })
