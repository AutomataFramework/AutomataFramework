import { setClosedBoxes3D } from '../light-volumes/closed.ts'
import { clamp, rendererHost, type Renderer } from '@automataframework/core'
import { targetSet, type RenderTexture } from '@automataframework/core/render'
import { Matrix4, Vector4 } from 'three/webgpu'
import { projection, type Shot } from '../cameras/camera.ts'
import type { NodeTrace } from '../render-graph/types.ts'
import { renderOwners } from '../figure-draw/deform/deformers.ts'
import { graphView } from '../stage/frame/view.ts'
import { frameHooks3D } from '../stage/frame/listener.ts'
import type { Surface } from '../stage/stage.ts'
import { sessions } from './texture.ts'
import type { SecondView } from './types.ts'

type ViewRequest = SecondView & { projection?: ReturnType<typeof projection> }
const tiers = ['low', 'medium', 'high', 'ultra'] as const
type Pipelines = Surface['views']['pipelines']

export function viewRecord(stage: Surface, renderer: Renderer, into?: RenderTexture) {
  const { owner, list, filters, now } = stage.views
  let tick = 0
  const targets = targetSet(owner.texture, () => tick)
  const viewOwner = { ...owner, targets }
  const graph = graphView(viewOwner, [], now, filters, renderer, true, false, into)
  const hooks = frameHooks3D()
  return {
    owner: viewOwner,
    close: graph.controls.close,
    read: graph.read,
    trace: graph.trace,
    publish: graph.publish,
    draw(matrix: ReturnType<typeof projection>, shot: Shot, pipelines: Pipelines) {
      tick++
      graph.sync(pipelines, pipelines.quality())
      const draws = list(matrix, () => {})
      return graph.draw(draws, shot, hooks)
    },
  }
}
export function clipProjection(matrix: ReturnType<typeof projection>, clip: NonNullable<SecondView['clip']>) {
  // Replace the zero-depth plane, preserving the farthest retained corner of the clip volume.
  const { x, y, z } = clip.normal3D
  const plane = new Vector4(x, y, z, -clip.distance)
  const projected = plane.clone().applyMatrix4(new Matrix4().fromArray(matrix).invert().transpose())
  const span = Math.abs(projected.x) + Math.abs(projected.y) + Math.max(0, projected.z) + projected.w
  if (!(span > 0)) return false
  plane.toArray().forEach((value, axis) => (matrix[axis * 4 + 2] = value / span))
  return true
}
function draw(record: ReturnType<typeof viewRecord>, into: RenderTexture, view: ViewRequest, main: Pipelines) {
  const { width, height } = into
  const { camera, look, filters = [], cutAt, clip } = view
  const near = cutAt === undefined ? camera.near : clamp(camera.position3D.y - cutAt, camera.near, camera.far)
  if (!(near < camera.far)) throw RangeError('Cut the view before the far plane.')
  const shot = { ...camera, near, ...(view.atmosphere && { atmosphere: view.atmosphere }) }
  const matrix = view.projection ?? projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
  if (clip && !clipProjection(matrix, clip)) return false
  const ceiling = tiers.indexOf(main.quality())
  const requested = view.quality ? tiers.indexOf(view.quality) : ceiling - 1
  const tier = tiers[clamp(requested, 0, ceiling)]!
  record.draw(matrix, shot, { ...main, ...main.forView(look, tier, filters) })
  return true
}

export function installViews(stage: Surface, renderer: Renderer) {
  if (!stage.views?.owner) return
  const { owner, pipelines, filters } = stage.views
  renderOwners.set(renderer, owner)
  const boxes = Symbol.for('@automataframework/3d/closed-boxes')
  const parts = rendererHost(renderer)?.parts
  const { begin, present, trace3D, release, shutdown } = stage
  const records = new Map<RenderTexture, ReturnType<typeof viewRecord>>()
  let closedBoxes: string[] = []
  parts?.set(boxes, (ids: Iterable<string>) => {
    closedBoxes = [...ids]
    setClosedBoxes3D(owner, closedBoxes)
    for (const record of records.values()) setClosedBoxes3D(record.owner, closedBoxes)
  })
  const requests = new Map<RenderTexture, ViewRequest>()
  let requested = 0
  const rows: NodeTrace[] = []
  sessions.set(owner, {
    request(into, view) {
      for (const entry of view.filters ?? [])
        if (entry.on && !filters.some((filter) => filter.name === entry.name && filter.space === 'scene'))
          throw Error('Second views need a scene filter: ' + entry.name)
      if (requested++ >= pipelines.passes().views) {
        const idle = { passes: 0, draws: 0, triangles: 0, cpuMilliseconds: 0, gpuMilliseconds: undefined }
        rows.push({ node: into.name, skipped: true, reason: 'views', ...idle })
        return
      }
      requests.set(into, { ...view, camera: structuredClone(view.camera) })
    },
    release(into) {
      requests.delete(into)
      records.get(into)?.close()
      records.delete(into)
    },
  })
  stage.begin = () => {
    requested = 0
    rows.length = 0
    requests.clear()
    begin()
  }
  stage.present = () => {
    present()
    for (const [into, view] of requests) {
      let record = records.get(into)
      if (!record) {
        record = viewRecord(stage, renderer, into)
        setClosedBoxes3D(record.owner, closedBoxes)
        records.set(into, record)
      }
      if (!draw(record, into, view, pipelines)) {
        requests.delete(into)
        continue
      }
      for (const row of record.trace()) rows.push({ ...row, node: into.name + '/' + row.node })
    }
    // Publish only after every camera has sampled the previous frame.
    for (const into of requests.keys()) records.get(into)!.publish()
  }
  stage.trace3D = () => [...trace3D(), ...rows]
  stage.shutdown = () => {
    for (const record of records.values()) record.close()
    records.clear()
    shutdown()
  }
  stage.release = () => {
    for (const into of records.keys()) into.destroy()
    parts?.delete(boxes)
    renderOwners.delete(renderer)
    sessions.delete(owner)
    release()
  }
  return () => Math.max(0, pipelines.passes().views - requested)
}
