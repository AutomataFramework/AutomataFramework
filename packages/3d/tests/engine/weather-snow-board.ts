import { weatherPrograms } from './weather-programs.ts'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { vintage, modern, type LookOptions } from '../../src/look.ts'
import { atmospherePresets } from '../../src/look/appearance-settings.ts'
import { courtyard, picture, width, height } from './courtyard.ts'

type Layers = NonNullable<LookOptions['weatherLayers']>
type Sample = {
  mode: string
  rain?: number
  wetness?: number
  snow?: number
  layers?: Layers
  overhead?: boolean
  time?: number
  still?: boolean
}
const ground = { sheets: false, spindrift: false }
const samples: Sample[] = [
  { mode: 'off' },
  { mode: 'zero', snow: 0 },
  { mode: 'rain', rain: 1, layers: ground },
  { mode: 'wet', wetness: 1, layers: ground },
  { mode: 'explicit', rain: 1, wetness: 1, layers: ground },
  { mode: 'dry', rain: 1, wetness: 0, layers: ground },
  { mode: 'drops', rain: 1, wetness: 0 },
  { mode: 'buildup', snow: 0.94, layers: { ...ground, crystals: false } },
  { mode: 'crystals', snow: 0.94, layers: ground },
  { mode: 'overhead', snow: 0.94, layers: { ...ground, crystals: false }, overhead: true },
  { mode: 'glints', snow: 0.94, layers: ground, overhead: true },
  { mode: 'bare', snow: 0.94, layers: { ...ground, buildup: false, crystals: false } },
  { mode: 'drift', snow: 0.94, layers: { sheets: false } },
  { mode: 'flakes', snow: 0.94, layers: { spindrift: false } },
  { mode: 'storm', snow: 0.94, rain: 0.5, wetness: 0 },
  { mode: 'later', snow: 0.94, rain: 0.5, wetness: 0, time: 3 },
  { mode: 'still', snow: 0.94, rain: 0.5, wetness: 0, time: 3, still: true },
  { mode: 'frozen', snow: 0.94, rain: 0.5, wetness: 0, time: 8, still: true },
  { mode: 'clear' },
  { mode: 'gradient', snow: 0.94, layers: ground },
  { mode: 'sky', snow: 0.94, layers: ground },
  { mode: 'fog', snow: 0.94, layers: ground },
  { mode: 'clouds', snow: 0.94, layers: ground },
  { mode: 'rain-disabled', rain: 1, wetness: 0, layers: { rain: false } },
  { mode: 'wetness-disabled', rain: 1, wetness: 1, layers: { ...ground, wetness: false } },
]

export const physical = (api: Api) => board(api, 'physical')
export const retro = (api: Api) => board(api, 'retro')
export const painted = (api: Api) => board(api, 'painted')

const board = (api: Api, lighting: 'physical' | 'retro' | 'painted') =>
  withOwner(api, async (owner) => {
    const programs = weatherPrograms(owner)
    const air = structuredClone(atmospherePresets.day!)
    air.wind = { direction: 18, speed: 3 }
    const backlight = { x: 0.12, y: 0.19, z: -0.97 }
    const density = air.fog.density
    const layers: Layers = {}
    const film = { time: 0 }
    const { graph, selection, problems, matrix, solid, shot } = await courtyard(
      owner,
      {
        looks: new Map(),
        atmospheres: new Map([[air.id, air]]),
      },
      undefined,
      undefined,
      undefined,
      {
        weatherLayers: layers,
        film,
        time: () => film.time,
        sectors: [
          {
            use: 'roofed',
            ceiling: 4,
            loop2D: [
              [-6, -4],
              [-1, -4],
              [-1, 5],
              [-6, 5],
            ],
          },
        ],
      },
    )
    selection.frame('high', false)
    graph.sync(selection, 'high')
    const results = []
    let dryShelter: Uint8Array | undefined
    try {
      graph.controls.resize(width, height)
      const preset = lighting === 'physical' ? modern : vintage
      const high = {
        ...preset.passes.low,
        post: 'screen' as const,
        refraction: false,
        antiAliasing: 'off' as const,
        bloom: 0,
        hdr: false,
        exposure: 'off' as const,
      }
      for (const sample of samples) {
        for (const key of Object.keys(layers) as (keyof Layers)[]) delete layers[key]
        Object.assign(layers, sample.layers)
        air.sun!.direction3D = sample.overhead ? { x: 0, y: 1, z: 0 } : backlight
        air.rain = sample.rain ?? 0
        if (sample.snow === undefined) delete air.snow
        else air.snow = sample.snow
        if (sample.wetness === undefined) delete air.wetness
        else air.wetness = sample.wetness
        air.fog.density = sample.mode === 'fog' ? 0.2 : density
        const atmosphere = ['gradient', 'sky', 'fog', 'clouds'].includes(sample.mode)
        const level = atmosphere
          ? {
              ...preset.passes.medium,
              post: 'screen' as const,
              refraction: false,
              fogModel: 'height' as const,
              sky: sample.mode === 'sky' ? ('scattering' as const) : ('gradient' as const),
              clouds: sample.mode === 'clouds' ? ('layer' as const) : ('off' as const),
            }
          : high
        film.time = sample.time ?? 0
        selection.clock.reset()
        selection.frame('high', !!sample.still)
        selection.setLook3D({
          ...preset,
          lighting,
          jitter: false,
          gridLines: 0,
          atmosphere: air.id,
          passes: { ...preset.passes, high: level },
        })
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        // oxlint-disable-next-line no-await-in-loop -- Read the view before changing weather.
        const bytes = await graph.readScreen()
        if (sample.mode === 'wet' || sample.mode === 'storm') programs.collect()
        const patch = bytes.slice(4 * (width * 324 + 96), 4 * (width * 324 + 176))
        dryShelter ??= patch
        let shelterChanged = 0
        for (let i = 0; i < patch.length; i += 4)
          if (patch[i] !== dryShelter[i] || patch[i + 1] !== dryShelter[i + 1] || patch[i + 2] !== dryShelter[i + 2])
            shelterChanged++
        results.push({
          shelterChanged,
          lighting,
          mode: sample.mode,
          ...picture(bytes),
          shelter: patch.toHex(),
          // oxlint-disable-next-line no-await-in-loop -- Hash the current frame.
          presented: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
          cards: graph.trace().find((row) => row.node === 'late-cards')?.draws ?? 0,
        })
      }
    } finally {
      graph.controls.close()
    }
    return { api: owner.gpu.api, problems, results, shaders: await programs.lines(api) }
  })
