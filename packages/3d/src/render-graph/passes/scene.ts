import { depthLayers } from '../building.ts'
import { solidOwners } from '../order/owners.ts'
import type { CardLayer } from '../late.ts'
import { orderedCards } from '../order/pass.ts'
import { translucent } from '../../figure-draw/splats/split.ts'
import { finishSolids } from '../../material-draw/instances.ts'
import { withStencil } from '../order/stencil.ts'
import { attachment } from '../../geometry/attachment.ts'
import { Color, Vector4, type Scene, type Camera, type RenderTarget } from 'three/webgpu'
import { texture } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import { batchPass } from '../../figure-draw/render/pass.ts'
import { currentPicture } from '../geometry/read.ts'
import { viewCamera } from '../geometry/camera.ts'
import type { FrameView3D, RenderNode, ScenePass } from '../types.ts'

export const clearSplats: ScenePass = { name: 'sorted splats', draws: 'clear' }
export const cullSolids = attachment<RenderNode, (scene: Scene, frame: FrameView3D) => (() => void) | undefined>()
export const beforeSolid = attachment<FrameView3D, (scene: Scene) => (() => void) | undefined>()
export const afterSolid = attachment<FrameView3D, () => void>()
function draw(
  owner: RenderOwner,
  pass: ScenePass,
  frame: FrameView3D,
  camera: Camera,
  batches: ReturnType<typeof batchPass> | undefined,
  owners: ReturnType<typeof solidOwners> | undefined,
) {
  const prepare =
    pass.draws === 'solid' && pass.outputs?.includes('owner')
      ? (group: Scene) => finishSolids(group, frame.draws)
      : undefined
  if (pass.scene) {
    prepare?.(pass.scene)
    const restore = owners && beforeSolid.get(frame)?.(pass.scene)
    const previous = owner.renderer.lighting
    try {
      if (pass.lighting) owner.renderer.lighting = pass.lighting
      if (owners) owners.draw(pass.scene, camera, frame.draws)
      else owner.renderer.render(pass.scene, camera)
    } finally {
      restore?.()
      owner.renderer.lighting = previous
    }
    return
  }
  if (!batches) return
  const colour = pass.into?.texture ?? currentPicture(owner, pass.colour ?? 'colour')
  if (pass.draws === 'late') {
    const draws = orderedCards(frame.draws.late ?? [], frame.camera.position3D)
    batches.draw(colour, { draws, late: true, sceneDepth: owner.targets.get(pass.depth ?? 'depth') }, camera)
    return
  }
  const { solid, faded } = frame.draws
  const shadow = pass.draws === 'shadow-casters'
  const sorted = solid.draws.filter((batch) => translucent.get(batch)?.order)
  if (pass.draws !== 'clear') {
    const draws = shadow
      ? solid.draws.filter((batch) => !translucent.get(batch))
      : sorted.length
        ? solid.draws.filter((batch) => !translucent.get(batch)?.order)
        : solid.draws
    batches.draw(colour, { ...solid, draws, shadow }, camera, prepare)
  }
  if (pass.draws === 'clear' && owner.renderer.autoClear) owner.renderer.clear()
  owner.renderer.autoClear = false
  if (shadow || pass.draws === 'solid') return
  if (sorted.length) batches.draw(colour, { draws: sorted }, camera)
  // Plain composites faded objects separately, once per object.
  if (pass === clearSplats) return
  for (const group of faded) batches.draw(colour, { draws: group.draws, blend: true }, camera)
}

export function scenePass(
  owner: RenderOwner,
  pass: ScenePass & { layer?: CardLayer },
  stencil?: import('../../materials/material.ts').StencilState,
  figures?: import('../look.ts').FigureShaders,
) {
  const { renderer, targets } = owner
  const { outputs = [], into, clear, colour = 'colour', depth = 'depth' } = pass
  if (
    (colour === 'owner' || outputs.includes('owner') || into?.target.textures.some((part) => part.name === 'owner')) &&
    pass.draws !== 'solid'
  )
    throw Error(`"${pass.name}" can write owner only for solid draws.`)
  if (colour === null && (!pass.scene || into || outputs.length))
    throw Error(`"${pass.name}" needs a prepared scene and no colour outputs to draw depth alone.`)
  const { layer } = pass
  const sampleDepth = pass.draws === 'late' && (!pass.scene || layer)
  const attachments = colour === null ? [] : [colour, ...outputs]
  const target = (): RenderTarget =>
    into?.target ??
    owner.target(
      attachments.map((name) => (pass.draws === 'late' ? currentPicture(owner, name) : targets.get(name))),
      sampleDepth ? undefined : targets.get(depth),
    )
  if (stencil && !into) targets.stencil(depth, true)
  const initial = target()
  const pictures = Object.fromEntries(
    attachments.map((name, index) => {
      const part = initial.textures[index]
      if (!part || (index && part.name !== name)) throw Error(`"${pass.name}" has no output "${name}".`)
      return [name, texture(part)]
    }),
  )
  if (initial.depthTexture) pictures[depth] = texture(initial.depthTexture)
  const owners = pass.scene && !into && outputs.includes('owner') ? solidOwners(owner, attachments, depth) : undefined
  const batches = pass.scene ? undefined : batchPass(owner, undefined, figures)
  const camera = viewCamera()
  const previous = new Color()
  const viewport = new Vector4()
  const background = clear && new Color().fromArray(clear)
  return {
    pictures,
    destroy() {
      owners?.destroy()
      batches?.destroy()
      layer?.destroy()
    },
    run(frame: FrameView3D): void | false | number {
      if (pass === clearSplats && !frame.draws.solid.draws.some((batch) => translucent.get(batch)?.order)) return false
      // Bind the exact owner attachments, including a history pair that may have turned since build.
      const current = target()
      attachments.forEach((name, index) => {
        pictures[name]!.value = current.textures[index]!
      })
      if (current.depthTexture) pictures[depth]!.value = current.depthTexture
      const view = camera(
        pass.camera?.(frame) ?? frame.camera,
        pass.viewport ? pass.viewport[2] / pass.viewport[3] : current.width / current.height,
      )
      viewport.copy(current.viewport)
      const auto = renderer.autoClear
      const alpha = renderer.getClearAlpha()
      renderer.getClearColor(previous)
      try {
        if (clear) background?.fromArray(clear)
        if (pass.viewport) current.viewport.set(...pass.viewport)
        renderer.setRenderTarget(current)
        renderer.autoClear = !!background
        if (background) renderer.setClearColor(background, clear?.[3] ?? 1)
        const layers = colour === null && pass.scene && depthLayers.get(pass.scene)
        if (layers) return layers.render(view)
        batches?.begin()
        if (layer) return layer.draw(view, frame)
        if (stencil) withStencil(renderer, stencil, () => draw(owner, pass, frame, view, batches, owners))
        else draw(owner, pass, frame, view, batches, owners)
        if (pass.draws === 'solid' && outputs.includes('owner')) afterSolid.get(frame)?.()
      } finally {
        batches?.finish()
        current.viewport.copy(viewport)
        renderer.autoClear = auto
        renderer.setClearColor(previous, alpha)
      }
    },
  }
}
