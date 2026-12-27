import { cardPicking } from '../picking/cards.ts'
import { composition } from '../composition/pictures.ts'
import { orderCards, type Card } from '../composition/order.ts'
import type { PipelineManifest, Renderer } from '@automataframework/core'
import {
  filterRunner,
  type FilterEntry,
  type ScreenFilter,
  type RenderTexture,
  filterAccess,
  openRenderOwner,
  quadMaterial,
  type ShaderSource,
  quads,
  quadPipelines as stagePipelines,
  stopRenderOwner,
} from '@automataframework/core/render'
import { OrthographicCamera, Scene } from 'three/webgpu'
import type { PictureView } from '../camera/projection.ts'

export async function openCards(canvas: HTMLCanvasElement) {
  const owner = await openRenderOwner(canvas)
  return cardView(owner)
}
function cardView(owner: import('@automataframework/core/render').RenderOwner) {
  const { renderer, programs } = owner
  const camera = new OrthographicCamera()
  const scene = new Scene()
  const batch = quads(owner, scene)
  const render = () => renderer.render(scene, camera)
  const pictures = composition(owner, batch, render)
  let sceneTarget: RenderTexture | undefined
  let runner: ReturnType<typeof filterRunner> | undefined
  let filters: readonly ScreenFilter[] = []
  let entries: readonly FilterEntry[] = []
  function reset() {
    pictures.trim()
    sceneTarget?.destroy()
    sceneTarget = undefined
    runner?.destroy()
    runner = undefined
  }
  return {
    owner,
    pictures,
    pick: cardPicking.bind(null, owner),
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
      entries =
        list ?? filters.filter((filter) => !filter.open).map(({ name }) => ({ id: name, name, settings: {}, on: true }))
    },
    list(next: readonly FilterEntry[]) {
      if (entries === next) return
      reset()
      entries = next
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
      sprites: Card[],
      used: number,
      view: PictureView,
      background: number,
      frame?: import('@automataframework/core').FrameView,
      player?: Renderer,
      grid?: { width: number; height: number },
    ) {
      const { matrix, depth = false } = view
      const composite = sprites.some((sprite, index) => index < used && sprite.effect)
      const direct = !composite && !depth && !entries.some((entry) => entry.on)
      if (sceneTarget && direct) reset()
      if (!composite) {
        pictures.trim()
        batch.prepare(sprites, used, matrix, depth)
      }
      renderer.setClearColor(background, 1)
      if (direct || !frame || !player) return render()
      const { width: columns, height: rows } = grid ?? frame
      if (sceneTarget?.width !== columns || sceneTarget.height !== rows) {
        reset()
        sceneTarget = owner.renderTexture('stage', { width: columns, height: rows, colour: 'rgba8unorm', depth })
      }
      runner ??= filterRunner(owner, filters, entries)
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(sceneTarget.target)
      try {
        if (composite) renderer.clear()
        else render()
      } finally {
        renderer.setRenderTarget(before)
      }
      if (composite) {
        const cards = sprites.slice(0, used)
        cards.sort(orderCards)
        pictures.run(sceneTarget.texture, cards, view)
      }
      runner.draw(sceneTarget.texture, frame, filterAccess(player))
    },
    shutdown() {
      reset()
      batch.reset()
      // The 3D graph keeps its named targets across runs on this canvas.
      programs.shutdown()
    },
    destroy(keepOwner = false) {
      reset()
      batch.destroy()
      if (!keepOwner) stopRenderOwner(owner)
    },
  }
}
