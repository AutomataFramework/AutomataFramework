import { vertexLightRequested } from '../../draw/vertex-light.ts'
import { hasSprites } from '../../sprites/batch.ts'
import { currentPicture } from '../geometry/read.ts'
import { spriteView } from '../geometry/sprites.ts'
import { applyStencil } from '@automataframework/core/render'
import {
  Timer,
  GPUTimer,
  NodeMaterial,
  QuadMesh,
  RenderPipeline,
  type TextureNode,
  type ComputeNode,
} from 'three/webgpu'
import { texture } from 'three/tsl'
import type { RenderOwner, ShaderNode } from '@automataframework/core/render'
import { bypassInput, building, computeGroups, computeEnabled, skyRebuilt, staticCasters } from '../building.ts'
import { missingInputs, orderedNodes } from '../order/order.ts'
import { isLate, lateLayers, noLateDraw, type CardLayer } from '../late.ts'
import { displayPass } from './raw.ts'
import { beforeSolid, cullSolids, scenePass } from '../passes/scene.ts'
import type { FrameView3D, NodeTrace, RenderGraph, RenderNode, ScenePass } from '../types.ts'

type Step = (frame: FrameView3D) => void | false | number
type Build = {
  figures: import('../look.ts').FigureShaders | undefined
  owner: RenderOwner
  pictures: Map<string, ShaderNode>
  release: (() => void)[]
  refresh: (() => void)[]
}

function picture(build: Build, name: string, previous = false) {
  const {
    owner: { targets },
    pictures,
    refresh,
    release,
  } = build
  const held = pictures.get(name)
  if (held && !previous) return held
  if (previous && !targets.hasHistory(name)) throw Error(`"${name}" has no history.`)
  const current = targets.get(name)
  const blank = previous
    ? build.owner.texture(name + ' before first frame', {
        ...current.description,
        width: 1,
        height: 1,
        use: ['read', 'target'],
      })
    : undefined
  if (blank) release.push(() => blank.destroy())
  const get = () => (previous ? (targets.previous(name) ?? blank!) : currentPicture(build.owner, name))
  const node = texture(get().texture)
  // A current picture and its history must keep different bindings after a camera cut.
  Object.assign(node, { mergeable: false })
  refresh.push(() => {
    node.value = get().texture
  })
  if (!previous) pictures.set(name, node)
  return node
}

function screen(build: Build, name: string, output: ShaderNode, last: boolean, stencil: RenderNode['stencil']) {
  const { owner, release } = build
  const { renderer } = owner
  const target = () => owner.target([owner.targets.get(name)], stencil ? owner.targets.get('depth') : undefined)
  picture(build, name)
  if (last && !stencil) {
    const pipeline = new RenderPipeline(renderer, output)
    pipeline.outputColorTransform = false
    release.push(() => pipeline.dispose())
    return () => {
      renderer.setRenderTarget(target())
      pipeline.render()
    }
  }
  const material = new NodeMaterial()
  material.fragmentNode = output
  material.name = name
  if (stencil) {
    applyStencil(material, stencil, stencil.reference)
    material.depthTest = material.depthWrite = false
  }
  const quad = new QuadMesh(material)
  release.push(() => material.dispose())
  return () => {
    renderer.setRenderTarget(target())
    const clear = renderer.autoClear
    try {
      if (stencil) renderer.autoClear = false
      quad.render(renderer)
    } finally {
      renderer.autoClear = clear
    }
  }
}

function compile(build: Build, node: RenderNode, last: boolean, warm: boolean) {
  const { owner, pictures } = build
  const steps: Step[] = []
  const scenes = new Set<ShaderNode>()
  for (const name of node.reads) picture(build, name)
  const result = building(owner, node.name, () =>
    node.build({
      owner,
      read: (name) => picture(build, name),
      previous: (name) => picture(build, name, true),
      scene(pass: ScenePass & { layer?: CardLayer }) {
        if (isLate(node) && pass.colour) {
          // Cards blend in place. Keep the existing picture for filters and allocate the pass on its first draw.
          const output = picture(build, pass.colour)
          scenes.add(output)
          function schedule(draw: typeof pass, active: (frame: FrameView3D) => boolean) {
            let cards: ReturnType<typeof scenePass> | undefined
            steps.push(
              (frame) => active(frame) && (cards ??= scenePass(owner, draw, node.stencil, build.figures)).run(frame),
            )
            build.release.push(() => (cards ? cards.destroy() : draw.layer?.destroy()))
          }
          const layer = lateLayers.get(node)
          const drawCards = node.when!
          if (layer) schedule({ ...pass, layer }, (frame) => !drawCards(frame) || layer.active(frame))
          schedule(pass, drawCards)
          return { [pass.colour]: output }
        }
        const scene = scenePass(owner, pass, node.stencil, build.figures)
        build.release.push(scene.destroy)
        steps.push(scene.run)
        for (const value of Object.values(scene.pictures)) scenes.add(value)
        return scene.pictures
      },
      compute(step) {
        const enabled = computeEnabled.get(step)
        if (owner.gpu.api !== 'webgpu') throw Error(`"${node.name}" needs compute on WebGPU.`)
        steps.push(() => (enabled && !enabled() ? false : void owner.renderer.compute(step as ComputeNode)))
      },
    }),
  )
  const group = computeGroups.get(node)
  if (group)
    steps.push(() => {
      if (group.length) owner.renderer.compute(group)
      return group.length
    })
  for (const name of node.writes) {
    const value = result[name]
    if (!value) throw Error(`"${node.name}" did not build "${name}".`)
    if (scenes.has(value)) pictures.set(name, value)
    else {
      const draw = screen(build, name, value, last && name === node.writes.at(-1), node.stencil)
      steps.push(draw)
      // Three compiles on first draw. Prime a conditional filter in its own target before the first frame.
      if (warm) {
        const previous = owner.renderer.getRenderTarget()
        try {
          draw()
        } finally {
          owner.renderer.setRenderTarget(previous)
        }
      }
    }
  }
  return steps
}

function measured(
  owner: RenderOwner,
  now: () => number,
  node: Pick<RenderNode, 'name' | 'when' | 'update' | 'droppedVolumes' | 'droppedLampPictures'>,
  steps: Step[] | undefined,
) {
  const { renderer } = owner
  const timer = owner.gpu.features.has('timestamp-query') ? new GPUTimer(renderer) : undefined
  let latest: number | undefined
  let serial = 0,
    resolved = 0
  return (frame: FrameView3D): NodeTrace => {
    const trace: NodeTrace = {
      node: node.name,
      passes: 0,
      draws: 0,
      triangles: 0,
      cpuMilliseconds: 0,
      gpuMilliseconds: undefined,
      skipped: true,
    }
    const skip = !steps || (node.when?.(frame) === false && !lateLayers.get(node)?.active(frame))
    if (node.name === 'atmosphere') trace.skyRebuilds = skip ? 0 : 1
    if (skip) {
      if (isLate(node)) trace.reason = noLateDraw
      return trace
    }
    trace.skipped = false
    const info = renderer.info.render
    const { drawCalls, triangles } = info
    const start = now()
    timer?.begin()
    try {
      node.update?.(frame)
      const dropped = node.droppedLampPictures?.()
      if (dropped?.length) trace.droppedLampPictures = dropped
      if (node.droppedVolumes) trace.droppedVolumes = node.droppedVolumes()
      if (node.name === 'atmosphere' && skyRebuilt.get(node)) trace.skyRebuilds = Number(skyRebuilt.get(node)!())
      for (const run of steps) {
        const count = run(frame)
        if (count !== false) trace.passes += count ?? 1
      }
    } finally {
      if (timer) {
        const sample = ++serial
        trace.gpuMilliseconds = latest
        void timer.end().then(
          (result) => {
            trace.gpuMilliseconds = result?.delta
            if (sample > resolved) {
              resolved = sample
              latest = result?.delta
            }
          },
          () => {
            trace.gpuMilliseconds = undefined
          },
        )
      }
    }
    const count = staticCasters.get(node)
    if (count) trace.staticCasters = count()
    trace.cpuMilliseconds = now() - start
    trace.draws = info.drawCalls - drawCalls
    trace.triangles = info.triangles - triangles
    return trace
  }
}

function frameClock() {
  const timer = new Timer()
  return () => {
    timer.update()
    return timer.getElapsed() * 1000
  }
}

export function createRenderGraph3D(owner: RenderOwner, nodes: readonly RenderNode[], now = frameClock()): RenderGraph {
  return buildGraph(owner, nodes, [], now)
}

export function buildGraph(
  owner: RenderOwner,
  nodes: readonly RenderNode[],
  extra: readonly RenderNode[],
  now: () => number,
  materialStencil = false,
  warm?: RenderNode,
  figures?: Build['figures'],
) {
  const all = [...nodes, ...extra]
  const omitted = missingInputs(all, (node) => owner.gpu.api === 'webgl2' && node.compute === 'optional')
  const sorted = orderedNodes(
    all.filter((node) => !omitted.has(node)),
    new Set([...omitted.keys()].map((node) => node.name)),
  )
  const { renderer } = owner
  const noCompute = owner.gpu.api === 'webgl2'
  const required = sorted.find((node) => node.compute === 'required')
  if (noCompute && required) throw Error(`"${required.name}" requires compute, unavailable on WebGL2.`)
  const stencil = materialStencil || sorted.some((node) => node.stencil)
  owner.targets.stencil('depth', stencil)
  const build: Build = { owner, figures, pictures: new Map(), release: [], refresh: [] }
  let traces: NodeTrace[] = []
  let destroyed = false
  function destroy() {
    if (destroyed) return
    destroyed = true
    for (const release of build.release.toReversed()) release()
  }
  try {
    for (const node of omitted.keys()) if (!extra.includes(node)) build.release.push(() => node.destroy?.())
    const lastScreen = sorted.findLastIndex((node) => !isLate(node))
    const runs = sorted.map((node, index) => {
      const borrowed = extra.includes(node)
      if (!borrowed) build.release.push(() => node.destroy?.())
      if (noCompute && node.compute === 'optional') {
        const skipped = measured(owner, now, node, undefined)
        return (frame: FrameView3D) => ({ ...skipped(frame), reason: 'Compute needs WebGPU.' })
      }
      if (!borrowed) build.release.push(() => node.shutdown?.())
      node.resize?.(owner, owner.targets.width, owner.targets.height)
      const run = measured(owner, now, node, compile(build, node, index === lastScreen, node === warm))
      const input = bypassInput.get(node)
      if (!input) return run
      // Route the live binding after the pass. Later history refreshes must not undo a bypass.
      const source = build.pictures.get(input) as TextureNode
      const name = node.writes[0]!
      const output = build.pictures.get(name) as TextureNode
      const routed = texture(output.value)
      Object.assign(routed, { mergeable: false })
      build.pictures.set(name, routed)
      return (frame: FrameView3D) => {
        const trace = run(frame)
        routed.value = trace.skipped ? source.value : output.value
        return trace
      }
    })
    // The visibility group reads last frame's pyramid just before solid draws, then rebuilds it from their depth.
    const visibility = sorted.find((node) => node.name === 'visibility')
    const cull = visibility && !noCompute && cullSolids.get(visibility)
    const graded = sorted.findLastIndex((node) => !isLate(node) && node.writes.includes('screen'))
    const display = sorted.findLastIndex((node) => node.writes.includes('screen'))
    let raw: ReturnType<typeof measured> | undefined
    for (const [node, reason] of omitted) {
      const skip = measured(owner, now, node, undefined)
      runs.push((frame) => ({ ...skip(frame), reason }))
    }
    return {
      stencil,
      names: sorted.map((node) => node.name),
      shutdown() {
        for (const node of sorted.toReversed()) if (!noCompute || node.compute !== 'optional') node.shutdown?.()
      },
      run(frame: FrameView3D, afterGrade?: (frame: FrameView3D) => void) {
        if (destroyed) throw Error('This render graph was destroyed.')
        if (hasSprites.get(frame.draws)) spriteView(frame.draws, frame.camera)
        const previous = renderer.getRenderTarget()
        try {
          // The first render can advance the library clock and rotate history targets.
          let refreshed = -1
          traces = []
          let dispatched = false
          if (cull)
            beforeSolid.set(frame, (scene) => {
              const restore = cull(scene, frame)
              dispatched = !!restore
              return restore
            })
          runs.forEach((run, index) => {
            if (refreshed !== renderer.info.frame) {
              refreshed = renderer.info.frame
              for (const refresh of build.refresh) refresh()
            }
            const trace = run(frame)
            if (dispatched && trace.node === 'visibility') trace.passes++
            traces.push(trace)
            if (index === graded) afterGrade?.(frame)
            if (index === display && frame.draws.raw?.length) {
              if (!raw) {
                const pass = displayPass(owner, figures)
                build.release.push(pass.destroy)
                raw = measured(owner, now, { name: 'raw' }, [pass.run])
              }
              traces.push(raw(frame))
            }
          })
          if (vertexLightRequested.get(frame.draws))
            traces.push({
              node: 'vertexColour',
              reason: 'vertexColour: light omitted',
              skipped: true,
              passes: 0,
              draws: 0,
              triangles: 0,
              cpuMilliseconds: 0,
              gpuMilliseconds: undefined,
            })
        } finally {
          if (cull) beforeSolid.delete(frame)
          renderer.setRenderTarget(previous)
        }
      },
      trace: () => traces,
      destroy,
    }
  } catch (error) {
    destroy()
    throw error
  }
}
