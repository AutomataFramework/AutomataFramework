import { setInputs, type RenderOwner, type RenderTexture } from '@automataframework/core/render'
import { OrthographicCamera, Mesh, PlaneGeometry, Scene } from 'three/webgpu'
import { materialLibrary } from '../../material-draw/library.ts'
import { channels } from '../../materials/colour.ts'
import { clipTransform, stencilMesh } from '../../figure-draw/render/geometry.ts'
import type { Surface } from '../../stage/stage.ts'
import { createRenderTexture, releaseView, renderView } from '../../views/texture.ts'
import { mirrorSurfaces, reflectedView } from './camera.ts'
import { maskState, mirrorShader, sampleState } from './shader.ts'

function rectangle(owner: RenderOwner) {
  const geometry = new PlaneGeometry()
  const scene = new Scene()
  const camera = new OrthographicCamera()
  owner.programs.add([mirrorShader])
  function part(sample: boolean) {
    const state = sample ? sampleState : maskState
    const choice = { features: sample ? ['PICTURE'] : [] }
    const mesh = new Mesh(geometry, owner.programs.program(mirrorShader, choice, state).material)
    mesh.frustumCulled = false
    mesh.renderOrder = Number(sample)
    if (sample) stencilMesh(mesh, { ...state.stencil, reference: 128 })
    scene.add(mesh)
    return mesh
  }
  const mask = part(false),
    sample = part(true)
  return {
    draw(surface: ReturnType<typeof mirrorSurfaces>[number], sky: readonly number[], picture?: RenderTexture) {
      const { strength, roughness } = surface.mirror
      const transform = clipTransform(surface.matrix, owner.renderer.coordinateSystem)
      const base = surface.material && materialLibrary.get(owner.programs)?.get(surface.material)?.material
      const tint = base && picture ? (base.linearColour ?? channels(base.colour)) : sky
      stencilMesh(mask, { ...maskState.stencil, reference: picture ? 128 : 0 })
      setInputs(mask, { transform, finish: [...tint, 1] })
      sample.visible = !!picture
      if (picture)
        setInputs(sample, {
          transform,
          picture: picture.texture,
          finish: [4 / picture.width, 4 / picture.height, roughness, strength],
        })
      owner.renderer.render(scene, camera)
    },
    destroy() {
      geometry.dispose()
      scene.dispatchEvent({ type: 'dispose' })
    },
  }
}

/** Attach the planar pass to the main camera only. Secondary cameras cannot request mirrors. */
export function installMirrors(stage: Surface, available: () => number) {
  const { owner, planar, pipelines } = stage.views
  const { renderer, targets } = owner
  const pictures = new Map<string, RenderTexture>()
  let plane: ReturnType<typeof rectangle> | undefined
  function clear() {
    for (const picture of pictures.values()) releaseView(owner, picture)
    pictures.clear()
    plane?.destroy()
    plane = undefined
  }
  planar.prepare = (scene) => {
    if (
      pipelines.passes().reflections === 'planar' &&
      pipelines.frameLook() &&
      scene?.objects.some(({ visible, components }) => visible && components?.mirror3D)
    )
      return true
    if (plane) clear()
    return false
  }
  planar.draw = (frame) => {
    const surfaces = mirrorSurfaces(frame, available())
    const width = Math.ceil(frame.width / 2),
      height = Math.ceil(frame.height / 2)
    for (const [id, picture] of pictures) {
      if (
        picture.width === width &&
        picture.height === height &&
        surfaces.some((item) => item.id === id && item.selected)
      )
        continue
      releaseView(owner, picture)
      pictures.delete(id)
    }
    if (!surfaces.length) return
    plane ??= rectangle(owner)
    const previous = renderer.getRenderTarget(),
      auto = renderer.autoClear
    const target = owner.target([targets.get('colour')], targets.get('depth'))
    try {
      renderer.autoClear = false
      if (previous) target.viewport.copy(previous.viewport)
      renderer.setRenderTarget(target)
      for (const surface of surfaces) {
        const { id, selected, placement } = surface
        const picture = pictures.get(id)
        if (selected) {
          const into = picture ?? createRenderTexture(owner, 'mirror/' + id, { width, height, colour: 'rgba8unorm' })
          pictures.set(id, into)
          renderView(owner, into, reflectedView(frame.camera, placement, frame.draws.projection))
        }
        plane.draw(surface, pipelines.frameLook()!.air.sky.horizon, picture)
      }
    } finally {
      renderer.setRenderTarget(previous)
      renderer.autoClear = auto
    }
  }
  const { shutdown, release } = stage
  stage.shutdown = () => {
    clear()
    shutdown()
  }
  stage.release = () => {
    clear()
    release()
  }
}
