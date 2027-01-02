import { BoxGeometry, Matrix4, Mesh, PlaneGeometry, Scene } from 'three/webgpu'
import { setInputs, type RenderOwner } from '@automataframework/core/render'
import type { RenderNode, ScenePass } from '../render-graph/types.ts'
import type { CardLayer } from '../render-graph/late.ts'
import type { BuiltScene } from '../built-scene/types.ts'
import { clipTransform } from '../figure-draw/render/geometry.ts'
import { filmOffset } from '../shaders/shared/layout.ts'
import { decalFeatures, decalShader, decalState } from '../shaders/decals/project.ts'
import { pools } from './pool.ts'
import { decalRows } from './rows.ts'

export function drawDecals(
  owner: RenderOwner,
  nodes: RenderNode[],
  built: BuiltScene | null,
  view: { film: Float32Array } | { projection: Float32Array; viewport?: ScenePass['viewport'] },
) {
  const pool = pools.get(owner)
  if (!pool) return
  const project = 'film' in view
  const projection = project ? view.film.subarray(filmOffset.projection, filmOffset.projection + 16) : view.projection
  const viewport = project ? undefined : view.viewport
  const forward = nodes.find((node) => node.name === 'forward')!
  const build = forward.build
  forward.build = (context) => {
    const result = build(context)
    const { picture, flush } = decalRows(owner, pool, built?.surfaces?.materials)
    const hdr = owner.targets.get('colour').description.format === 'rgba16float'
    const features = decalFeatures(project, hdr)
    const program = owner.programs.program(decalShader, { features }, decalState(project))
    const mesh = new Mesh(project ? new BoxGeometry() : new PlaneGeometry(), program.material)
    mesh.geometry.name = 'mesh'
    mesh.frustumCulled = false
    const scene = new Scene()
    scene.add(mesh)
    const inverse = new Matrix4()
    const layer: CardLayer = {
      draw(camera, frame) {
        if (!pool.count) return 0
        flush(frame.milliseconds)
        mesh.count = pool.count
        setInputs(mesh, {
          transform: clipTransform(projection, owner.renderer.coordinateSystem),
          ring: [pool.first, pool.size],
          marks: picture,
          ...(project && {
            ...(!hdr && { film: view.film }),
            inverse: inverse.fromArray(projection).invert().elements,
            sceneDepth: owner.targets.get('depth'),
          }),
        })
        owner.renderer.render(scene, camera)
        return 1
      },
      destroy() {
        mesh.geometry.dispose()
        mesh.dispatchEvent({ type: 'dispose' })
        scene.dispatchEvent({ type: 'dispose' })
        picture.destroy()
      },
    }
    const pass: ScenePass & { layer: CardLayer } = {
      name: 'decals',
      scene,
      layer,
      draws: project ? 'late' : 'clear',
      ...(viewport && { viewport }),
    }
    context.scene(pass)
    return result
  }
}
