import { readBuiltScene, readLightField, type Material } from '@automataframework/3d/scene'
import { createLook, modern, regionLightmaps, contactPool } from '@automataframework/3d/look'
import { withOwner, type Api } from '../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../3d/src/cameras/camera.ts'
import { definitionOf } from '../../3d/src/look-definition/definition.ts'
import { graphView } from '../../3d/src/stage/frame/view.ts'
import { selectLook3D } from '../../3d/src/stage/pipeline-select/select.ts'
import { picture, width, height } from '../../3d/tests/engine/courtyard.ts'
import { subjects } from './subjects.ts'

const load = async (name: string) => new Uint8Array(await (await fetch('/' + name)).arrayBuffer())

async function board(api: Api, file: string, materials: Record<string, Material>) {
  const lightField = readLightField(await load(file))
  const scene = readBuiltScene(await load('shell.glb'), { light: lightField })
  const built = { ...scene, surfaces: { materials, pictures: {} } }
  const bakedMeshes = await regionLightmaps(lightField, scene.meshes)
  return withOwner(api, async (owner) => {
    const device = Reflect.get(owner.renderer.backend, 'device') as GPUDevice | undefined
    const problems: string[] = []
    device?.addEventListener('uncapturederror', (event) => problems.push(event.error.message))
    const graph = graphView(owner, [], () => 0)
    const look = createLook(modern, {
      lightField,
      bakedMeshes,
      time: () => 0,
      contactPools: [-1.48, 1.48].map((x) => contactPool({ x, y: 0, z: 0.42 })),
      sun: { direction3D: { x: 0, y: 1, z: 0 }, strength: 0, lux: 95000, colour: [0, 0, 0] },
    })
    const state = await definitionOf(look)!.load(owner, graph.controls, built)
    const selection = selectLook3D([look], new Map([[look, state]]), 'modern', undefined, owner.gpu)
    const ultra = {
      ...modern.passes.ultra,
      sunShadow: 'off' as const,
      globalLight: 'baked' as const,
      lightmapFilter: 'bicubic' as const,
      antiAliasing: 'off' as const,
      lightFieldCoefficients: 9 as const,
      resolutionScale: 1,
      bloom: 0,
      ambientOcclusion: 'off' as const,
    }
    selection.setLook3D({ ...modern, passes: { ...modern.passes, ultra } })
    selection.frame('ultra', false)
    graph.sync(selection, 'ultra')
    const shot = {
      position3D: { x: 0, y: 1.65, z: 5.6 },
      target3D: { x: 0, y: 1.4, z: 0 },
      projection: { type: 'perspective' as const, fieldOfView: 39 },
    }
    const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
    const solid = { background: [0, 0, 0, 1], draws: subjects(matrix), program: { pass: 'mesh' as const } }
    const capture = async () => {
      graph.controls.resize(width, height)
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      const bytes = await graph.readScreen()
      const labels = (await graph.read()).owner
      function region(id: number) {
        const sum = [0, 0, 0]
        let pixels = 0
        for (const [index, value] of labels.entries())
          if (value === id) {
            pixels++
            for (let channel = 0; channel < 3; channel++) sum[channel]! += bytes[index * 4 + channel]!
          }
        return { pixels, rgb: sum.map((value) => value / pixels) }
      }
      return {
        png: picture(bytes).png,
        presented: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
        probes: lightField.positions3D.length,
        mesh: region(81),
        splat: region(82),
        wall: region(3),
      }
    }
    const frame = await capture().finally(() => graph.controls.close())
    return {
      ...frame,
      api: owner.gpu.api,
      name: owner.gpu.name,
      fallback: device?.adapterInfo.isFallbackAdapter,
      problems,
      bytes: owner.bytes(),
    }
  })
}
Object.assign(window, { board })
export type Board = typeof board
