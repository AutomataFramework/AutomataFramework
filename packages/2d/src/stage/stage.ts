import type { ScreenFilter, FilterEntry, ShaderModule } from '@automataframework/core'
import {
  coreKinds,
  sceneActions,
  doorAction,
  stageCards2D,
  type Shading,
  type Module,
  type Place,
  type SimulationView,
  type Simulation,
  type Renderer,
  group,
  doorChanged,
  pagePoint2D,
} from '@automataframework/core'
import { type Shown, type Rectangle, insideView, viewOf } from '../renderer/fit.ts'
import {
  backgroundColor,
  beginFrame,
  present,
  rendererName2D,
  setUncovered,
  showArea,
  stage2D,
  started,
  startRenderer,
  uncoveredView2D,
  type Stage2D,
} from '../renderer/renderer.ts'
import { connectCards, stageLights } from './cards.ts'
import { gameArea, sortLayers, stageUnits } from '../camera/projection.ts'
import { cameraForFrame, cameraRig2D, cameraState2D, cameraDirector2D, between } from '../camera/rig.ts'
import { cameras2D } from '../scene/cameras.ts'
import { path2D } from '../scene/path.ts'
import { tilemap2D } from '../scene/tilemap.ts'
import { drawTilemap2D, tileBlocks, releaseOldBlocks } from '../draw/tiles.ts'
import { plane2D, drawSet2D, label2D, shape2D, sprite2D, spriteStyle2D } from '../draw/draw.ts'
import { loadSpriteShaders } from '../renderer/shader.ts'
import { loadTextures } from '../draw/sprites.ts'
import { scene2D, sceneKind2D } from '../scene/scene.ts'
import { drawObjects } from '../draw/objects.ts'
import { sceneObjects, sceneSubjects2D } from '../scene/subjects.ts'
import { coverOf, edgeFill2D } from './edge.ts'

// How soft the edge fill is: its blur, and how far past the box it runs so the blur does not fade to black.
const blur = 12
const px = (value: number): string => `${value}px`
const place = (element: HTMLElement, at: Rectangle): void => {
  Object.assign(element.style, { left: px(at.left), top: px(at.top), width: px(at.width), height: px(at.height) })
}

export type ModuleOptions2D = {
  shading?: Shading
  shaders?: readonly ShaderModule[]
  filters?: readonly ScreenFilter[]
  filterList?: readonly FilterEntry[]
  pixelArt?: boolean
  pixelsPerUnit?: number
  canvas?: HTMLCanvasElement
  /** The id of a `scene2D` file. `findSubject` and `changeObject2D` then know its things by name. */
  scene?: string
}

export function module2D(options: ModuleOptions2D = {}): Module {
  const units = stageUnits(options.pixelsPerUnit ?? 1)
  const shaders = options.shaders ?? []
  const names = shaders.map((source) => source.name)
  const { scene } = options
  const subjects = scene === undefined ? undefined : sceneSubjects2D(scene)
  const follow = (simulation: Simulation) => {
    const camera = scene && simulation.content(scene2D, scene).camera
    if (camera) cameraRig2D(simulation, camera)
  }
  return {
    name: '2d',
    camera2D: cameraDirector2D,
    offers: { shaders: names },
    build(engine) {
      engine
        .kinds(
          sceneKind2D({ components: engine.components2D }),
          cameras2D,
          tilemap2D,
          path2D,
          coreKinds.palette,
          coreKinds.emitter,
          coreKinds.pipelines,
          coreKinds.clip2D,
          ...(names.length ? [coreKinds.shader] : []),
        )
        .traits(sprite2D, shape2D, label2D, spriteStyle2D, plane2D)
        .actions(
          ...sceneActions,
          doorAction((simulation, id, opened) => {
            if (!subjects) throw Error('Name the scene that holds the door.')
            subjects.finder.change2D(simulation, id, { visible: !opened })
            simulation.trigger(doorChanged, { id, open: opened })
          }),
        )
        .shared(stage2D, stageCards2D, cameraState2D, tileBlocks, ...(subjects?.keys ?? []))
        .subjects(...(subjects ? [subjects.finder] : []))
        .systems({
          onTick: scene ? [group('camera 2D', [follow], { phase: 'late' })] : [],
          onPrepare: [
            group('begin 2D', [(simulation, renderer) => prepare(simulation, renderer, options.scene)], {
              before: ['*'],
            }),
            drawSet2D,
          ],
          onDraw: [group('present 2D', [present], { after: ['*'] })],
        })
    },
    async openRenderer(renderer) {
      await open(renderer, options, units)
    },
  }
}

const readCamera = ({ simulation, settings }: { simulation: SimulationView; settings: string | undefined }) =>
  cameraForFrame(simulation, settings)

function prepare(simulation: SimulationView, renderer: Renderer, id?: string) {
  const live = started(renderer)
  releaseOldBlocks(renderer)
  beginFrame(renderer)
  live.content = simulation.content
  const scene = id ? simulation.content(scene2D, id) : undefined
  if (live.planes.scene !== scene) live.planes = sortLayers(scene)
  live.layer = live.planes.player
  if (!live.composed && scene?.filters) live.cards.list(scene.filters as unknown as readonly FilterEntry[])
  const source = { simulation, settings: scene?.camera }
  const camera = readCamera(source)
  const from = camera && renderer.previous(source, readCamera, 'camera2D')
  live.camera =
    from && camera && renderer.tickProgress < 1 && !simulation.shared(cameraState2D).rig.cut
      ? between(from, camera, renderer.tickProgress)
      : camera
  for (const map of scene?.tilemaps ?? []) drawTilemap2D(renderer, map)
  if (scene) {
    const objects = sceneObjects(simulation, scene)
    live.lights = stageLights(renderer, objects)
    drawObjects(renderer, simulation, objects)
  }
}

async function open(renderer: Renderer, options: ModuleOptions2D, units: ReturnType<typeof stageUnits>) {
  const { parent, manifest } = renderer
  const pixelArt = options.pixelArt ?? renderer.pixelArt ?? false
  const supplied = options.canvas ?? renderer.canvas
  const size: [number, number] = manifest?.size ?? [supplied?.width ?? 300, supplied?.height ?? 150]
  const [width, height] = size
  const canvas = supplied ?? Object.assign(document.createElement('canvas'), { width, height })
  if (!supplied) canvas.style.position = 'absolute'
  canvas.style.touchAction = 'none'
  canvas.style.imageRendering = pixelArt ? 'pixelated' : 'auto'
  const live = await startRenderer(renderer, { canvas, width, height, pixelArt })
  live.shading = options.shading ?? 'unlit'
  if (options.filters?.length && !renderer.plan.moduleNames.includes('3d')) {
    const filters = await Promise.all(
      options.filters.map((filter) =>
        manifest && renderer.read && filter.open ? filter.open(manifest, renderer.read) : filter,
      ),
    )
    live.cards.configure(filters, options.filterList)
  }
  if (!supplied) parent.append(canvas)
  const edge = edgeFill(renderer, canvas)
  live.copyEdge = edge.copy
  live.release = () => {
    edge.remove()
    if (!supplied) canvas.remove()
  }
  const images = manifest?.assets.filter((asset) => asset.kind === 'image') ?? []
  if (images.length > 0) {
    if (!renderer.read) throw Error('Pass a read function to openRenderer to load the images in automata.json.')
    await loadTextures(renderer, images, renderer.read)
  }
  if (options.shaders?.length) await loadSpriteShaders(renderer, options.shaders)
  await live.cards.warm(renderer.pipelines, renderer.pipelineProgress)
  const stage = renderer.shared(stage2D)
  Object.assign(stage, {
    kind: '2d',
    ...units,
    canvas,
    stats: live.counter.stats,
    rendererName: () => rendererName2D(renderer),
    pipelines: live.cards.owner.programs.seen,
    background: () => backgroundColor(renderer),
    resolution: () => live.resolution,
    ...layout(renderer, canvas, { size, pixelArt, supplied: !!supplied, edge }),
  } satisfies Stage2D)
  if (renderer.plan.moduleNames.includes('3d')) connectCards(renderer, options)
  else renderer.setStage?.(stage, (ms) => live.counter.time('updateMs', ms))
}

function edgeFill(renderer: Renderer, canvas: HTMLCanvasElement) {
  let edge: { element: HTMLCanvasElement; copy(): void } | undefined
  function show(at: Rectangle, boxWidth: number, boxHeight: number) {
    const room =
      at.left > 0.5 || at.top > 0.5 || at.left + at.width < boxWidth - 0.5 || at.top + at.height < boxHeight - 0.5
    if (!room && !edge) return
    if (!edge) {
      const element = document.createElement('canvas')
      element.style.cssText = `position:absolute;pointer-events:none;filter:blur(${blur}px) brightness(70%)`
      canvas.before(element)
      edge = { element, ...edgeFill2D(element, canvas, () => backgroundColor(renderer), started(renderer).now) }
    }
    edge.element.hidden = !room
    place(edge.element, coverOf({ width: boxWidth, height: boxHeight }, at, 2 * blur))
  }
  return {
    show,
    copy() {
      if (edge && !edge.element.hidden) edge.copy()
    },
    remove: () => edge?.element.remove(),
  }
}

function layout(
  renderer: Renderer,
  canvas: HTMLCanvasElement,
  options: { size: [number, number]; pixelArt: boolean; supplied: boolean; edge: ReturnType<typeof edgeFill> },
) {
  const { size, pixelArt, supplied, edge } = options
  const [width, height] = size
  const grows = renderer.manifest?.grows ?? 'both'
  let shown: Shown = {
    scale: 1,
    canvas: { left: 0, top: 0, width, height },
    origin: [0, 0],
    view: { left: 0, top: 0, right: width, bottom: height },
  }
  // The game's pixels the canvas covers.
  let drawn: Rectangle = { left: 0, top: 0, width, height }
  let box: [number, number, Rectangle | undefined] | undefined
  let clearBox: Rectangle | undefined
  const updateUncovered = (): void => setUncovered(renderer, insideView(shown, clearBox))
  let cap = Number.POSITIVE_INFINITY
  const fit = (boxWidth: number, boxHeight: number, keep?: Rectangle): void => {
    box = [boxWidth, boxHeight, keep]
    shown = viewOf({
      box: { width: boxWidth, height: boxHeight },
      keep: keep ?? { left: 0, top: 0, width: boxWidth, height: boxHeight },
      size,
      grows,
      wholeSteps: pixelArt,
    })
    const { scale, canvas: at, origin } = shown
    if (supplied) Object.assign(canvas.style, { width: px(at.width), height: px(at.height) })
    else place(canvas, at)
    drawn = {
      left: (at.left - origin[0]) / scale,
      top: (at.top - origin[1]) / scale,
      width: at.width / scale,
      height: at.height / scale,
    }
    // Pixel art stays at its own size and is grown by whole numbers, which keeps it sharp. Anything else is drawn
    // at the size it is shown, on this screen's own pixel grid (or fewer pixels, under the graphics setting's cap).
    const wanted = pixelArt ? undefined : scale * Math.min(cap, globalThis.devicePixelRatio || 1)
    showArea(renderer, drawn, shown.view, wanted)
    const { cards } = started(renderer)
    if (cards.display()) {
      const density = globalThis.devicePixelRatio || 1
      const across = Math.round(at.width * density),
        down = Math.round(at.height * density)
      if (canvas.width !== across || canvas.height !== down) cards.owner.renderer.setSize(across, down, false)
    }
    updateUncovered()
    edge.show(at, boxWidth, boxHeight)
  }
  return {
    toPage(point: Place) {
      const live = started(renderer)
      const parent = renderer.parent.getBoundingClientRect()
      if (!live.camera || 'z' in point) return pagePoint2D(point, shown, parent)
      const area = gameArea(live)
      return pagePoint2D(
        {
          x: drawn.left + (point.x - area.left) * live.camera.zoom,
          y: drawn.top + (point.y - area.top) * live.camera.zoom,
        },
        shown,
        parent,
      )
    },
    /**
     * Shows the game in a box of this size: the part always seen whole inside `keep` (the whole box when left out)
     * and as big as it fits, the rest of the box filled as the game grows.
     */
    fit,
    /** How the game is shown now: its scale, the canvas's box and its 0, 0 in the box's pixels, and the view. */
    view: () => ({ ...structuredClone(shown), uncovered: uncoveredView2D(renderer) }),
    /** The shell's clear rectangle in the same box pixels as fit's keep. Omit to restore the full view. */
    setUncoveredArea(next?: Rectangle): void {
      clearBox = next && { ...next }
      updateUncovered()
    },
    /**
     * The part always seen, in the canvas's own pixels (its `width` and `height`), so `drawImage(canvas, left, top,
     * width, height, ...)` copies just that part: a save's picture looks the same from every screen.
     */
    visibleArea(): Rectangle {
      const { scale, canvas: at, origin } = shown
      const across = canvas.width / at.width
      const down = canvas.height / at.height
      return {
        left: (origin[0] - at.left) * across,
        top: (origin[1] - at.top) * down,
        width: width * scale * across,
        height: height * scale * down,
      }
    },
    /** Draws at most `cap` device pixels per screen point (the graphics setting); pixel art is unchanged. */
    limitPixelRatio(next: number): void {
      cap = next
      if (box) fit(...box)
    },
    /** Where in the game's own pixels a point on the page is: outside the part always seen too (under 0, or past). */
    pointAt(x: number, y: number): [number, number] {
      const at = canvas.getBoundingClientRect()
      const area = gameArea(started(renderer))
      return [area.left + ((x - at.left) * area.width) / at.width, area.top + ((y - at.top) * area.height) / at.height]
    },
  }
}
