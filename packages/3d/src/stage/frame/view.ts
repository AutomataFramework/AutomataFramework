import { swayState } from '../../cameras/sway/state.ts'
import { clearDecals3D, configureDecals } from '../../decals/pool.ts'
import { attachment } from '../../geometry/attachment.ts'
import { meadowView } from '../../foliage/grass/meadow.ts'
import { particleNodes } from '../../particles/nodes.ts'
import { drawLimits } from '../../appearance/later/passes.ts'
import { detailFrame } from '../../detail-levels/blend.ts'
import { maskView } from '../../figure-draw/view-mask/index.ts'
import { splatView } from './splats.ts'
import { pickingView } from '../../picking/view.ts'
import { prepareMaterials } from '../../material-draw/instances.ts'
import { frameNotes } from '../../look/notes.ts'
import type { PhotoSettings } from '../../cameras/photo/photo.ts'
import { photoFilter } from '../../filters/photo.ts'
import { enabledFilters } from '../../lens/filters/presentation.ts'
import { screenFilters } from '../../filters/nodes.ts'
import { nativeColour, nativeScreen, readPhysical } from '../../render-graph/geometry/read.ts'
import { afterSolid } from '../../render-graph/passes/scene.ts'
import { fadedObjects } from '../../render-graph/passes/fade.ts'
import { paletteSnapFilter, unpackOwner, unpackDepth, type RenderOwner } from '@automataframework/core/render'
import { AlwaysDepth, NodeMaterial, QuadMesh } from 'three/webgpu'
import { mrt, texture } from 'three/tsl'
import { buildGraph } from '../../render-graph/execution/graph.ts'
import type { RenderNode, FrameView3D } from '../../render-graph/types.ts'
import type { FrameTargets, Shot } from '../../draw/list.ts'
import type { FrameHooks } from './listener.ts'
import { figureStyle } from '../../render-graph/figures.ts'
import { lineClock, mostLines, renderLines } from '../../appearance/lines.ts'
import { distance3D, type Projection, type QualityLevel } from '@automataframework/core'
import type { selectLook3D } from '../pipeline-select/select.ts'
type DrawPlanar = (frame: FrameView3D) => void
export const planarPass = attachment<RenderOwner, (scene: FrameView3D['draws']['scene']) => DrawPlanar | undefined>()
export function frameView(
  size: Pick<FrameView3D, 'width' | 'height' | 'lines' | 'nativeWidth' | 'nativeHeight' | 'historyReset'>,
  draws: FrameView3D['draws'],
  shot: Shot,
  quality: QualityLevel,
  milliseconds: number,
  tick: number,
  projection?: Projection,
  photo = false,
): FrameView3D {
  return {
    ...size,
    milliseconds,
    tick,
    tickProgress: 0,
    photo,
    fading: !!draws.faded.length,
    draws,
    quality,
    camera: {
      ...shot,
      near: shot.near ?? 0.1,
      far: shot.far ?? 400,
      projection: projection ?? shot.projection ?? { type: 'perspective', fieldOfView: shot.fieldOfView ?? 50 },
    },
  }
}
export function graphView(
  owner: RenderOwner,
  extra: readonly RenderNode[],
  now: () => number,
  filters: readonly import('@automataframework/core/render').ScreenFilter[] = [],
  player?: import('@automataframework/core').Renderer,
  secondary = false,
  photos = false,
  destination?: import('@automataframework/core/render').RenderTexture,
) {
  const { targets, renderer } = owner
  let reflect: DrawPlanar | undefined
  const head: RenderNode[] = []
  const tail: RenderNode[] = []
  let meadow: ReturnType<typeof meadowView>
  let detail: ReturnType<typeof detailFrame>
  let prepareSplats = splatView()
  let splats: ReturnType<typeof prepareSplats> | undefined
  let fade: ReturnType<typeof fadedObjects> | undefined
  let graph: ReturnType<typeof buildGraph> | undefined
  let orthographic = false
  let materialStencil = false
  let droppedPasses = false
  let decals = false
  let key = ''
  let sceneKey = ''
  let releaseScene: (() => void) | undefined
  let level: QualityLevel = 'medium'
  let selection: ReturnType<typeof selectLook3D>
  const activeLighting = () => selection.frameLook()?.look.lighting ?? selection.selected().lighting
  let frameTargets: FrameTargets
  let material: NodeMaterial
  let quad: QuadMesh
  const grid = { gridLines: 0 }
  let previous = { lines: 0, milliseconds: 0 }
  let cameraCuts = 0
  let frames = 0,
    first = true
  function close(keepScene = false) {
    fade?.destroy()
    fade = undefined
    graph?.destroy()
    meadow?.destroy()
    meadow = undefined
    material?.dispose()
    graph = undefined
    if (!keepScene) {
      detail = undefined
      prepareSplats = splatView()
      releaseScene?.()
      releaseScene = undefined
    }
    targets.destroy()
  }
  const photo = photos ? photoFilter() : undefined
  let output: () => string
  let picture: ReturnType<typeof texture>
  const readScreen = () => owner.read(targets.get(output()))
  let phase: 'postSolid' | 'final' = 'final'
  async function read() {
    const lighting = activeLighting()
    const { width, height } = targets
    const [colour, labels, packed] = await Promise.all([
      nativeColour.get(owner)?.(phase) ??
        (lighting === 'physical' ||
        ((lighting === 'retro' || lighting === 'painted') && selection.passes().post === 'film')
          ? readPhysical(owner, quad)
          : owner.read(targets.get('colour'))),
      owner.read(targets.get('owner')),
      owner.read(targets.get('depth')),
    ])
    return { width, height, colour, owner: unpackOwner(labels), depth: unpackDepth(packed) }
  }
  function resize(across: number, down: number) {
    const look = selection.selected()
    const state = selection.state()
    const settings = selection.look3D()
    const lighting = activeLighting()
    const passes = selection.passes()
    const film = passes.post === 'film' && ['physical', 'retro', 'painted'].includes(lighting)
    const enabled = enabledFilters(settings.filters, selection.lessMotion())
    const grade = selection.frameLook()?.grade
    const pixel = enabled.some((entry) => entry.name === 'pixel')
    grid.gridLines = lighting === 'plain' ? 0 : (settings.gridLines ?? look.start.gridLines ?? 0)
    if (!pixel && passes.lineScale === 1 && !passes.lineDistance && across < down) grid.gridLines *= down / across
    const scale = grid.gridLines
      ? mostLines(grid, passes, down) / down
      : typeof passes.resolutionScale === 'number'
        ? passes.resolutionScale
        : (state?.scale?.() ?? 1)
    const width = Math.max(1, Math.round(across * scale)),
      height = Math.max(1, Math.round(down * scale))
    const activeLook = selection.current() === look.name
    const particles = secondary ? 0 : settings.passes[level].gpuParticles
    const scene = JSON.stringify([
      look.name,
      lighting,
      activeLook,
      particles,
      settings.edges,
      settings.outline,
      settings.splatFootprint,
      [settings.vertexSnap, settings.affineWarp, settings.ditherFades],
      passes,
      grade?.strongDeband ? 'strong' : grade?.deband,
      state?.revision?.(),
    ])
    const palettes = paletteSnapFilter.live(player?.host, enabled)
    const layout = [orthographic, materialStencil, !!reflect, head.length, tail.length, width, height, across, down]
    const next = JSON.stringify([layout, scene, enabled, palettes?.key])
    if (next === key && graph) return
    close(sceneKey === scene)
    if (lighting !== 'plain') meadow = meadowView(state, level, passes.grassBlades)
    sceneKey = scene
    if (!secondary) releaseScene = state?.releaseScene
    if (!destination) renderer.setSize(across, down, false)
    targets.resize(width, height)
    const registry = pixel && state?.filters ? [...state.filters, ...filters] : filters
    nativeScreen.set(
      owner,
      passes.upscale !== 'off' ||
        !!destination ||
        (film && !!reflect) ||
        enabled.some(
          (entry) =>
            entry.name === 'colourMatrix' ||
            registry.some((item) => item.name === entry.name && item.space !== 'display'),
        ),
    )
    const appearance = { ...settings, lighting }
    const nodes =
      secondary && state?.secondaryNodes && selection.frameLook()
        ? state.secondaryNodes(owner, () => selection.frameLook()!, orthographic, activeLook)
        : (secondary && state ? state.nodes : look.nodes)(owner, appearance, passes, orthographic)
    const active = palettes
      ? registry.map((filter) => (filter.name === paletteSnapFilter.name ? palettes.open() : filter))
      : registry
    const stock = pixel && !palettes ? state?.filters?.find((filter) => filter.name === 'paletteSnap') : undefined
    const display = { width: across, height: down }
    const effects = screenFilters(
      owner,
      active,
      enabled,
      player,
      () => frames,
      passes,
      photo,
      stock,
      grade,
      nodes,
      display,
    )
    output = effects.output
    const passesInOrder = [...particleNodes(particles, lighting === 'physical', nodes), ...nodes, ...effects.nodes]
    const last = tail.map((node) => ({ ...node, after: [...passesInOrder, ...extra].map((pass) => pass.name) }))
    const early = head.map((node) => ({ ...node, before: [...passesInOrder, ...extra].map((pass) => pass.name) }))
    const plain = lighting === 'plain' && state?.figures ? figureStyle(state.figures, settings) : undefined
    graph = buildGraph(
      owner,
      [...passesInOrder, ...last],
      [...early, ...extra],
      now,
      materialStencil,
      effects.warm,
      plain,
    )
    material = new NodeMaterial()
    picture = texture(targets.get(output()).texture)
    material.fragmentNode = destination?.target.textures[1]
      ? mrt({ output: picture, owner: texture(targets.get('owner').texture) })
      : picture
    material.depthTest = material.depthWrite = !!destination?.target.depthTexture
    if (material.depthWrite) {
      material.depthFunc = AlwaysDepth
      material.depthNode = texture(targets.get('depth').texture).r
    }
    quad = new QuadMesh(material)
    frameTargets = {
      width,
      height,
      colour: film && passes.hdr ? 'rgba16float' : 'rgba8unorm',
      depth: graph.stencil ? 'depth24plus-stencil8' : 'depth24plus',
      owner: 'rgba8unorm',
      read,
      drawFaded(objects) {
        if (lighting === 'plain') (fade ??= fadedObjects(owner, plain)).draw(objects)
      },
    }
    key = next
    first = true
  }
  const controls = {
    close,
    resize,
    targets() {
      if (graph) resize(renderer.domElement.width, renderer.domElement.height)
      return frameTargets
    },
    bytes() {
      const { textures, buffers } = owner.bytes()
      return textures + buffers
    },
  }
  return {
    controls,
    head,
    tail,
    shutdown() {
      if (!secondary) clearDecals3D(owner)
      graph?.shutdown()
    },
    read,
    readScreen,
    publish() {
      if (!destination) return
      const priorTarget = renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(destination.target)
        quad.render(renderer)
      } finally {
        renderer.setRenderTarget(priorTarget)
      }
    },
    lowered: () => splats?.lowered ?? [],
    trace: () => {
      const traces = graph?.trace() ?? []
      if (!traces.length) return traces
      const look = { ...selection.look3D(), lighting: activeLighting() }
      const { unread, omitted } = frameNotes(look, selection, level, droppedPasses)
      const area = selection.state()?.lampFrame?.lowered.find(({ pass }) => pass === 'areaLights')
      if (area) omitted.areaLights = { node: 'areaLights', reason: area.reason }
      const rows = [...traces]
      const { splatSorts = 0, splatOrderBytes = 0 } = splats ?? {}
      rows[0] = { ...rows[0]!, unread, splatSorts, splatOrderBytes }
      for (const { node, input, reason } of Object.values(omitted))
        if (!rows.some((row) => row.node === node))
          rows.push({
            node,
            skipped: true,
            reason: reason ?? 'Missing input "' + input + '".',
            draws: 0,
            passes: 0,
            triangles: 0,
            cpuMilliseconds: 0,
            gpuMilliseconds: undefined,
          })
      return rows
    },
    sync(looks: ReturnType<typeof selectLook3D>, quality: QualityLevel) {
      selection = looks
      level = quality
      if (!secondary && (decals || looks.passes().decals)) {
        const count = looks.passes().decals
        configureDecals(owner, count, activeLighting())
        decals = count > 0
      }
    },
    draw(
      draws: FrameView3D['draws'],
      shot: Shot,
      hooks: FrameHooks,
      projection?: Projection,
      compose?: (target: string) => void,
      camera?: PhotoSettings,
    ) {
      const look = selection.frameLook()
      if (look?.atCamera(shot, draws.scene) && !secondary) selection.state()?.configure?.(look)
      orthographic = (projection ?? shot.projection)?.type === 'orthographic'
      const passes = selection.passes()
      const materials = prepareMaterials(owner, draws, passes.materialPasses, drawLimits[level], activeLighting())
      reflect = planarPass.get(owner)?.(draws.scene)
      materialStencil = !!materials?.stencil || !!reflect
      droppedPasses = !!materials?.dropped
      try {
        const { width, height } = destination ?? renderer.domElement
        resize(width, height)
        const milliseconds = now()
        if (first) previous = { lines: 0, milliseconds }
        const distance = distance3D(shot.position3D, shot.target3D)
        const lines = renderLines(grid, passes, distance, height, previous, milliseconds)
        previous = lineClock(passes, previous, lines, milliseconds)
        const cuts = secondary || !player ? 0 : player.shared(swayState).cuts
        const size = {
          nativeWidth: targets.width,
          nativeHeight: targets.height,
          historyReset: first || cuts !== cameraCuts,
          lines,
          width: lines ? Math.max(1, Math.round((lines * width) / height)) : targets.width,
          height: lines || targets.height,
        }
        cameraCuts = cuts
        photo?.select(camera)
        const frame = frameView(size, draws, shot, level, milliseconds, frames++, projection, !!camera)
        detail = detailFrame(frame, selection, detail)
        const splatLod = selection.state()?.splatLod?.()
        splats = prepareSplats(frame, passes.translucentSplats, splatLod, selection.lessMotion())
        maskView(draws, shot)
        if (!secondary) selection.state()?.observe?.(frame)
        draws.faded.sort((a, b) => b.distance - a.distance || a.owner - b.owner)
        if (first) targets.forget()
        first = false
        let pick: ReturnType<typeof pickingView> | undefined
        const rendered = meadow ? { ...frame, draws: meadow.append(draws) } : frame
        afterSolid.set(rendered, () => {
          if (passes.post === 'screen') reflect?.(frame)
          pick = pickingView(owner, frame)
          phase = 'postSolid'
          try {
            hooks.postSolid(frameTargets, draws)
          } finally {
            phase = 'final'
          }
        })
        graph!.run(rendered, passes.post === 'film' ? reflect : undefined)
        pick ??= pickingView(owner, frame)
        compose?.(output())
        hooks.beforePresent(frameTargets)
        picture.value = targets.get(output()).texture
        if (!destination) {
          renderer.setRenderTarget(null)
          quad.render(renderer)
        }
        if (!secondary) selection.state()?.end?.()
        return pick
      } finally {
        detail?.release()
        materials?.release()
      }
    },
  }
}
