import { fogPrograms } from './fog-programs.ts'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { vintage, modern } from '../../src/look.ts'
import { atmospherePresets } from '../../src/look/appearance-settings.ts'
import { resolveScene, scene3D } from '../../src/scene.ts'
import { courtyard, picture, width, height } from './courtyard.ts'

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const air = structuredClone(atmospherePresets['vintage-day']!)
    Object.assign(air.fog, { colour: [0.01, 0.02, 0.06], falloff: 0, height: 0, scatter: 0, reach: 30 })
    const { graph, selection, problems, matrix, solid, shot } = await courtyard(owner, {
      looks: new Map(),
      atmospheres: new Map([[air.id, air]]),
    })
    selection.frame('high', false)
    graph.sync(selection, 'high')
    const programs = fogPrograms(owner, api, true)
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const path of ['distance', 'height', 'froxel'] as const) {
          if (api === 'webgl2' && path === 'froxel') continue
          for (const mode of ['empty', 'off', 'box', 'sphere', 'cone', 'outer', 'replace'] as const) {
            const room = mode === 'replace'
            const dense = room || mode === 'outer'
            air.fog.density = dense ? 0.35 : 0
            const high = {
              ...preset.passes.medium,
              fogVolumes: mode === 'off' || mode === 'empty' ? 0 : 8,
              volumetricFog: path === 'froxel' ? ('froxel' as const) : ('off' as const),
              fogModel: path === 'distance' ? ('distance' as const) : ('height' as const),
              antiAliasing: 'off' as const,
              refraction: false,
              bloom: 0,
            }
            selection.setLook3D({
              ...preset,
              lighting,
              gridLines: 0,
              atmosphere: air.id,
              passes: { ...preset.passes, high },
            })
            const cone = mode === 'cone'
            const scene = resolveScene(
              scene3D({
                format: 2,
                kind: 'scene3D',
                id: 'fog',
                objects:
                  mode === 'empty' || mode === 'outer'
                    ? []
                    : [
                        {
                          id: 'mist',
                          position3D: { x: 0, y: cone ? 3.2 : 1.7, z: room ? 0 : 2 },
                          components: {
                            fogVolume3D: {
                              shape: cone ? 'cone' : mode === 'sphere' ? 'sphere' : 'box',
                              size3D: { x: 1.15, y: cone ? 3 : 2, z: room ? 4 : 1 },
                              colour: [1, 0.02, 0.06],
                              density: room ? 0 : 3,
                              blend: room ? 'replace' : 'add',
                              edge: 0.1,
                            },
                          },
                        },
                      ],
              }),
            )
            if (mode === 'box') {
              for (let index = 1; index <= 8; index++) {
                const object = structuredClone(scene.objects[0]!)
                object.id = 'far-' + index
                object.world[12] = 100 + index
                scene.objects.push(object)
              }
            }
            const draws = { solid, projection: matrix, faded: [], scene }
            programs.label('volumes ' + lighting + ' ' + path + ' ')
            graph.draw(draws, shot, { postSolid() {}, beforePresent() {} })
            // oxlint-disable-next-line no-await-in-loop -- Read each configuration before the next draw.
            const bytes = await graph.readScreen()
            if (mode === 'box') programs.collect()
            const region = (left: number, top: number) => {
              const sums = [0, 0, 0]
              for (let y = top; y < top + 30; y++)
                for (let x = left; x < left + 30; x++)
                  for (let c = 0; c < 3; c++) sums[c] = sums[c]! + bytes[(y * width + x) * 4 + c]! / 900
              return sums
            }
            function redWidth(y: number) {
              let pixels = 0
              for (let x = 0; x < width; x++) {
                const offset = 4 * (y * width + x)
                if (bytes[offset]! - bytes[offset + 1]! > 100) pixels++
              }
              return pixels
            }
            function sample(x: number, y: number) {
              const offset = 4 * (y * width + x)
              return { red: bytes[offset]!, green: bytes[offset + 1]! }
            }
            results.push({
              sky: sample(320, 40),
              pillar: sample(140, 200),
              upper: redWidth(155),
              lower: redWidth(260),
              lighting,
              path,
              mode,
              ...picture(bytes),
              // oxlint-disable-next-line no-await-in-loop -- Hash the current screen before the next draw.
              presented: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
              window: Math.max(...Array.from({ length: 32 }, (_, x) => bytes[4 * (140 * width + 304 + x)]!)),
              dropped: graph.trace().find((row) => row.node === 'fog-volumes')?.droppedVolumes,
              centre: region(305, 215),
              outside: region(10, 220),
              nodes: graph.trace().map((row) => row.node),
            })
          }
        }
      }
    } finally {
      graph.controls.close()
    }
    return { api: owner.gpu.api, problems, results, lines: await programs.lines() }
  })
