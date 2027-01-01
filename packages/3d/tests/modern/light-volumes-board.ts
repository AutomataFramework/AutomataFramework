import { float, vec2, vec4 } from 'three/tsl'
import { segment, beam } from '../../src/light-volumes/beam.ts'
import { cone } from '../../src/light-volumes/cone.ts'
import { halo } from '../../src/light-volumes/halo.ts'
import { room } from '../engine/painted-board.ts'
import { slab3D } from '../vintage/hall.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { modern, vintage } from '../../src/look.ts'
import { projection } from '../../src/cameras/camera.ts'
import { resolveScene, scene3D } from '../../src/scene.ts'
import { setClosedBoxes3D } from '../../src/light-volumes/node.ts'
import { courtyard, width, height, picture } from '../engine/courtyard.ts'

async function digest(bytes: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).toHex()
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const arch = room('dusk-exterior', false)
    const meshes = arch.built.meshes
    for (const x of [-1.5, 1.15]) meshes.push(slab3D(x, 0, 0.5, 0.35, 3.4, 0.45, 'iron', meshes.length + 1))
    meshes.push(slab3D(-1.5, 3.4, 0.5, 3, 0.32, 0.45, 'stone', meshes.length + 1))
    const { graph, selection, problems, solid, shot } = await courtyard(owner, undefined, arch)
    const results = []
    const programs = new Map<string, string[]>()
    const { _objects } = owner.renderer as unknown as {
      _objects: {
        _renderObjects: Set<{
          material: { name: string }
          getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
        }>
      }
    }
    selection.frame('high', false)
    graph.sync(selection, 'high')
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        const high = { ...preset.passes.medium, antiAliasing: 'off' as const, refraction: false, bloom: 0 }
        selection.setLook3D({ ...preset, lighting, gridLines: 0, passes: { ...preset.passes, high } })
        for (const lens of ['perspective', 'orthographic'] as const) {
          const camera = lens === 'perspective' ? shot : { ...shot, projection: { type: lens, height: 5 } }
          const matrix = projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
          for (const mode of [
            'off',
            'door-closed',
            'beam',
            'beam-hard',
            'cone-open',
            'halo-open',
            'halo-occluded',
          ] as const) {
            const shape = mode.startsWith('halo') ? 'halo' : mode.startsWith('beam') ? 'beam' : 'cone'
            const hidden = mode === 'halo-occluded'
            const x = hidden ? (lens === 'perspective' ? 4 : 3.6) : 0
            const position3D = { x, y: shape === 'halo' ? 1.9 : 3.3, z: hidden ? -2.4 : 0 }
            const lightVolume3D = {
              shape,
              length: 4,
              radius: 1.05,
              strength: 1,
              colour: [1, 0.08, 0.02],
              soft: mode === 'beam-hard' ? 0 : 2,
              door: 'arch',
            }
            setClosedBoxes3D(owner, mode === 'door-closed' ? ['arch'] : [])
            const scene = resolveScene(
              scene3D({
                format: 2,
                kind: 'scene3D',
                id: 'lamps',
                objects: mode === 'off' ? [] : [{ id: 'lamp', position3D, components: { lightVolume3D } }],
              }),
            )
            const draws = { solid, projection: matrix, faded: [], scene }
            graph.draw(draws, camera, { postSolid() {}, beforePresent() {} })
            // oxlint-disable-next-line no-await-in-loop -- Read the current target before rendering the next case.
            const bytes = await graph.readScreen()
            for (const object of _objects['_renderObjects']) {
              const { name } = object.material
              if (!name.startsWith('light volume ')) continue
              const { vertexShader, fragmentShader } = object.getNodeBuilderState()
              programs.set(name, [vertexShader, fragmentShader])
            }
            results.push({
              lighting,
              lens,
              mode,
              ...picture(bytes),
              draws: graph.trace().find((row) => row.node === 'late-cards')?.draws,
              // oxlint-disable-next-line no-await-in-loop -- Hash this frame before releasing its pixels.
              presented: await digest(bytes.slice()),
            })
          }
        }
      }
    } finally {
      graph.controls.close()
    }
    const lines = await Promise.all(
      [...programs].map(async ([name, sources]) => {
        const hashes = await Promise.all(sources.map((source) => digest(new TextEncoder().encode(source))))
        return [api, name, hashes.join(' ')].join(' | ')
      }),
    )
    return { api: owner.gpu.api, results, lines, problems }
  })

export const samples = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(
      owner,
      'volume limits',
      [
        [0, 0, 0, 2, 0, 1, 0, 1],
        [0.5, 0.5, -1, 2, 0, 0, 1, 1],
        [0, 0.5, -2, 1, 0, 0, 1, 0],
        [0, 0.5, -2, 4, 0, 0, 1, 0],
      ],
      5,
      (read) => {
        const start = read(0)
        const ray = read(1)
        const hit = segment(start.xyz, ray.xyz, start.w, true)
        const cylinder = segment(start.xyz, ray.xyz, start.w, false)
        const glow = halo(vec2(0.5), vec4(0.5), vec2(0.25), (point) => point.x.greaterThan(0.5).select(ray.w, float(1)))
        return [
          hit.near,
          hit.far,
          cone(start.xyz, ray.xyz, hit.near, hit.far, float(1)),
          beam(cylinder, float(1)),
          glow,
        ]
      },
    ),
  )
