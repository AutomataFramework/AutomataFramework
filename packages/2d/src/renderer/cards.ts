import { clamp, coreKinds, type PipelineManifest } from '@automataframework/core'
import {
  filterRunner,
  type FilterEntry,
  type ScreenFilter,
  type RenderTexture,
  type FilterAccess,
  openRenderOwner,
  programGeometry,
  setInputs,
  stopRenderOwner,
} from '@automataframework/core/render'
import { Mesh, OrthographicCamera, Scene, type InstancedBufferGeometry } from 'three/webgpu'
import recorded from './pipelines.json' with { type: 'json' }
import { spriteCard2D, spriteState2D } from '../shaders/sprite-card.ts'
import type { Sprite } from './pictures.ts'
import type { Rectangle } from './fit.ts'

function geometryFor(count: number) {
  const capacity = 2 ** Math.ceil(Math.log2(count))
  return programGeometry('sprite2D', {
    centre: Array.from({ length: capacity * 3 }, () => 0),
  }) as InstancedBufferGeometry
}

function fill(geometry: InstancedBufferGeometry, sprites: Sprite[], start: number, end: number) {
  const { centre, axes, region, tint } = geometry.attributes
  for (let index = start; index < end; index++) {
    const { x, y, picture, scaleX, scaleY, rotation, tint: colour, alpha } = sprites[index]!
    const slot = index - start
    const across = (picture.width * scaleX) / 2
    const down = (picture.height * scaleY) / 2
    const cosine = Math.cos(rotation)
    const sine = Math.sin(rotation)
    centre!.setXYZ(slot, x, y, 0)
    axes!.setXYZW(slot, across * cosine, across * sine, -down * sine, down * cosine)
    region!.setXY(slot, picture.left, picture.share)
    const weight = clamp(alpha, 0, 1)
    tint!.setXYZW(
      slot,
      ((colour >> 16) * weight) / 255,
      (((colour >> 8) & 255) * weight) / 255,
      ((colour & 255) * weight) / 255,
      weight,
    )
  }
  geometry.instanceCount = end - start
  for (const attribute of [centre, axes, region, tint]) attribute!.needsUpdate = true
}

export async function openCards(canvas: HTMLCanvasElement) {
  const owner = await openRenderOwner(canvas)
  return cardView(owner)
}
function cardView(owner: import('@automataframework/core/render').RenderOwner) {
  const { renderer, programs } = owner
  programs.add([spriteCard2D])
  const { material } = programs.program(spriteCard2D, {}, spriteState2D)
  const linear = programs.program(spriteCard2D, { features: ['LINEAR'] }, spriteState2D).material
  const camera = new OrthographicCamera()
  const scene = new Scene()
  const runs: Mesh<InstancedBufferGeometry>[] = []
  function batch(index: number, count: number) {
    let mesh = runs[index]
    if (!mesh) {
      mesh = new Mesh(geometryFor(count), material)
      mesh.frustumCulled = false
      mesh.renderOrder = index
      scene.add(mesh)
      runs.push(mesh)
    } else if (mesh.geometry.getAttribute('centre').count < count) {
      mesh.geometry.dispose()
      mesh.geometry = geometryFor(count)
    }
    return mesh
  }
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
      const stagePipelines = coreKinds.pipelines.schema.parse(recorded)
      const hints = [...(game?.entries ?? []), ...stagePipelines.entries]
      const unique = new Map(hints.map((entry) => [entry.id, entry]))
      return programs.warmPipelines({ ...stagePipelines, entries: [...unique.values()] }, progress)
    },
    draw(
      sprites: Sprite[],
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
      let run = 0
      for (let start = 0; start < used;) {
        const picture = sprites[start]!.picture.atlas
        let end = start + 1
        while (end < used && sprites[end]!.picture.atlas === picture) end++
        const mesh = batch(run++, end - start)
        mesh.material = picture.description.filter === 'linear' ? linear : material
        mesh.visible = true
        fill(mesh.geometry, sprites, start, end)
        setInputs(mesh, { picture, transform })
        start = end
      }
      for (; run < runs.length; run++) runs[run]!.visible = false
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
      for (const mesh of runs) setInputs(mesh, {})
      owner.shutdown()
    },
    destroy(keepOwner = false) {
      reset()
      for (const mesh of runs) mesh.geometry.dispose()
      if (!keepOwner) stopRenderOwner(owner)
    },
  }
}
