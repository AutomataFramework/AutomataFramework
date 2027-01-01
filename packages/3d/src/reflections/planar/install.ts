import { setInputs, type RenderOwner, type RenderTexture } from '@automataframework/core/render'
import { Color, OrthographicCamera, Mesh, PlaneGeometry, Scene } from 'three/webgpu'
import { materialLibrary } from '../../material-draw/library.ts'
import { channels } from '../../materials/colour.ts'
import { clipTransform, stencilMesh } from '../../figure-draw/render/geometry.ts'
import { planarPass } from '../../stage/frame/view.ts'
import type { FrameView3D } from '../../render-graph/types.ts'
import type { Mirror } from '../../scene/placed/mirror.ts'
import { clipProjection } from '../../views/view.ts'
import type { Surface } from '../../stage/stage.ts'
import { createRenderTexture, releaseView, renderView } from '../../views/texture.ts'
import { mirrorSurfaces, reflectedView } from './camera.ts'
import { displayMask, displaySample, maskState, mirrorShader, sampleState } from './shader.ts'

function rectangle(owner: RenderOwner, film: boolean) {
  const geometry = new PlaneGeometry()
  const scene = new Scene()
  const camera = new OrthographicCamera()
  owner.programs.add([mirrorShader])
  function part(sample: boolean) {
    const state = sample ? (film ? displaySample : sampleState) : film ? displayMask : maskState
    const choice = { features: sample ? (film ? ['PICTURE', 'DISPLAY'] : ['PICTURE']) : [] }
    const mesh = new Mesh(geometry, owner.programs.program(mirrorShader, choice, state).material)
    mesh.frustumCulled = false
    mesh.renderOrder = Number(sample)
    if (sample) stencilMesh(mesh, { ...state.stencil, reference: 128 })
    scene.add(mesh)
    return mesh
  }
  const [mask, sample] = [part(false), part(true)]
  return {
    draw(surface: ReturnType<typeof mirrorSurfaces>[number], sky: readonly number[], picture?: RenderTexture) {
      const { strength, roughness } = surface.mirror
      const transform = clipTransform(surface.matrix, owner.renderer.coordinateSystem)
      const base = surface.material && materialLibrary.get(owner.programs)?.get(surface.material)?.material
      const light = base ? (base.linearColour ?? channels(base.colour)) : sky
      const tint = film ? new Color().fromArray(light).convertLinearToSRGB().toArray() : light
      stencilMesh(mask, { ...maskState.stencil, reference: picture ? 128 : 0 })
      setInputs(mask, { transform, finish: [...tint, 1] })
      sample.visible = !!picture
      if (picture) {
        const finish = [4 / picture.width, 4 / picture.height, roughness, strength]
        setInputs(sample, { transform, picture: picture.texture, finish })
      }
      owner.renderer.render(scene, camera)
    },
    destroy() {
      geometry.dispose()
      for (const child of [mask, sample, scene]) child.dispatchEvent({ type: 'dispose' })
    },
  }
}

/** Attach the planar pass to the main camera only. Secondary cameras cannot request mirrors. */
export function installMirrors(stage: Surface, available: () => number) {
  const { owner, pipelines } = stage.views
  const { renderer, targets } = owner
  const pictures = new Map<string, RenderTexture>()
  let plane: ReturnType<typeof rectangle> | undefined
  let film = false
  function clear() {
    for (const picture of pictures.values()) releaseView(owner, picture)
    pictures.clear()
    plane?.destroy()
    plane = undefined
  }
  planarPass.set(owner, (scene) => {
    const { post, reflections } = pipelines.passes()
    if (film !== (post === 'film')) clear()
    film = post === 'film'
    const active = (object: NonNullable<typeof scene>['objects'][number]) =>
      object.visible && (object.components?.mirror3D as Mirror | undefined)?.strength
    if (reflections === 'planar' && pipelines.frameLook() && scene?.objects.some(active)) return draw
    if (plane) clear()
    return undefined
  })
  function draw(frame: FrameView3D) {
    const surfaces = mirrorSurfaces(frame, available()).map((surface) => {
      if (!surface.selected) return Object.assign(surface, { view: undefined })
      const { clip, ...view } = reflectedView(frame.camera, surface.placement, frame.draws.projection)
      return Object.assign(surface, { view: clipProjection(view.projection, clip) ? view : undefined })
    })
    const size = { width: Math.ceil(frame.width / 2), height: Math.ceil(frame.height / 2) }
    for (const [id, picture] of pictures) {
      const keep = surfaces.some((item) => item.id === id && item.view)
      if (keep && picture.width === size.width && picture.height === size.height) continue
      releaseView(owner, picture)
      pictures.delete(id)
    }
    if (!surfaces.length) return
    plane ??= rectangle(owner, film)
    const previous = renderer.getRenderTarget()
    const target = owner.target([targets.get(film ? 'screen' : 'colour')], targets.get('depth'))
    const { autoClear } = renderer
    const viewport = target.viewport.clone()
    try {
      renderer.autoClear = false
      if (previous && !film) target.viewport.copy(previous.viewport)
      renderer.setRenderTarget(target)
      for (const surface of surfaces) {
        const { id, view } = surface
        const picture = pictures.get(id)
        if (view) {
          const into = picture ?? createRenderTexture(owner, 'mirror/' + id, { ...size, colour: 'rgba8unorm' })
          pictures.set(id, into)
          renderView(owner, into, view)
        }
        plane.draw(surface, pipelines.frameLook()!.air.sky.horizon, picture)
      }
    } finally {
      target.viewport.copy(viewport)
      renderer.setRenderTarget(previous)
      renderer.autoClear = autoClear
    }
  }
  const { shutdown, release } = stage
  stage.shutdown = () => {
    clear()
    shutdown()
  }
  stage.release = () => {
    planarPass.delete(owner)
    clear()
    release()
  }
}
