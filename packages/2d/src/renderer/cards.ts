import type { PipelineManifest } from '@automataframework/core'
import {
  filterRunner,
  type FilterEntry,
  type ScreenFilter,
  type RenderTexture,
  type FilterAccess,
  openRenderOwner,
  quadMaterial,
  type ShaderSource,
  quads,
  quadPipelines as stagePipelines,
  type Quad,
  stopRenderOwner,
} from '@automataframework/core/render'
import { OrthographicCamera, Scene } from 'three/webgpu'
import type { Rectangle } from './fit.ts'

export async function openCards(canvas: HTMLCanvasElement) {
  const owner = await openRenderOwner(canvas)
  return cardView(owner)
}
function cardView(owner: import('@automataframework/core/render').RenderOwner) {
  const { renderer, programs } = owner
  const camera = new OrthographicCamera()
  const scene = new Scene()
  const batch = quads(owner, scene)
  let sceneTarget: RenderTexture | undefined
  let runner: ReturnType<typeof filterRunner> | undefined
  let filters: readonly ScreenFilter[] = []
  let entries: readonly FilterEntry[] = []
  function reset() {
    sceneTarget?.destroy()
    sceneTarget = undefined
    runner?.destroy()
    runner = undefined
  }
  return {
    owner,
    register(source: ShaderSource) {
      const material = quadMaterial(source)
      programs.add([material])
      return material
    },
    fork() {
      const view = cardView(owner)
      view.configure(filters, entries)
      return view
    },
    configure(next: readonly ScreenFilter[], list?: readonly FilterEntry[]) {
      reset()
      filters = next
      entries = list ?? filters.map(({ name }) => ({ id: name, name, settings: {}, on: true }))
    },
    display() {
      return entries.some(
        (entry) => entry.on && filters.some((item) => item.name === entry.name && item.space === 'display'),
      )
    },
    warm(game?: PipelineManifest, progress?: (fraction: number) => void) {
      const hints = [...(game?.entries ?? []), ...stagePipelines.entries]
      const unique = new Map(hints.map((entry) => [entry.id, entry]))
      return programs.warmPipelines({ ...stagePipelines, entries: [...unique.values()] }, progress)
    },
    draw(
      sprites: Quad[],
      used: number,
      area: Rectangle,
      background: number,
      frame?: import('@automataframework/core').FrameView,
      access?: FilterAccess,
      grid?: { width: number; height: number },
    ) {
      const { left, top, width, height } = area
      const transform = [
        2 / width,
        0,
        0,
        0,
        0,
        -2 / height,
        0,
        0,
        0,
        0,
        1,
        0,
        -1 - (2 * left) / width,
        1 + (2 * top) / height,
        0,
        1,
      ]
      batch.prepare(sprites, used, transform)
      renderer.setClearColor(background, 1)
      if (!entries.some((entry) => entry.on) || !frame || !access) return renderer.render(scene, camera)
      const { width: columns, height: rows } = grid ?? frame
      if (sceneTarget?.width !== columns || sceneTarget.height !== rows) {
        reset()
        sceneTarget = owner.renderTexture('stage', { width: columns, height: rows, colour: 'rgba8unorm' })
      }
      runner ??= filterRunner(owner, filters, entries)
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(sceneTarget.target)
      try {
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(before)
      }
      runner.draw(sceneTarget.texture, frame, access)
    },
    shutdown() {
      reset()
      batch.reset()
      owner.shutdown()
    },
    destroy(keepOwner = false) {
      reset()
      batch.destroy()
      if (!keepOwner) stopRenderOwner(owner)
    },
  }
}
