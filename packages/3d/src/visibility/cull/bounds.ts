import { Box3, Matrix4, Mesh, type BufferGeometry, type Scene } from 'three/webgpu'
import { rigidDraw } from '../../render-graph/order/owners.ts'
import { figureOffset } from '../../uniform-layout/shared.ts'
import type { FrameView3D } from '../../render-graph/types.ts'
import { header, stride } from './kernel.ts'

type Pose = { source: Float32Array; elements: number[] }
type History = {
  camera: Float32Array
  view: Float32Array
  poses: Pose[]
  complete: boolean
  width: number
  height: number
  padding: number
}
export type Submission = { mesh: Mesh; first: number; count: number }

function instanceMatrix(geometry: BufferGeometry, index: number, matrix: Matrix4) {
  for (const [column, name] of ['columnX', 'columnY', 'columnZ'].entries()) {
    const axis = geometry.getAttribute(name)
    const values = matrix.elements
    values[column * 4] = axis.getX(index)
    values[column * 4 + 1] = axis.getY(index)
    values[column * 4 + 2] = axis.getZ(index)
    values[12 + column] = axis.getW(index)
  }
  return matrix
}

export function visibilityBounds() {
  let previous: History | undefined
  const boxes = new WeakMap<Float32Array, Box3>()
  return (scene: Scene, frame: FrameView3D) => {
    const {
      width,
      height,
      draws: { projection: camera },
    } = frame
    const submissions: Submission[] = []
    const poses: Pose[] = []
    let complete = !frame.fading
    let padding = 1
    let view: Float32Array | undefined
    const values: number[] = []
    const box = new Box3()
    for (const mesh of scene.children) {
      if (!(mesh instanceof Mesh) || mesh.material.depthWrite === false) continue
      const rigid = rigidDraw.get(mesh)
      const { geometry } = mesh
      const draw = rigid?.inputs.draw
      if (
        !rigid ||
        !(draw instanceof Float32Array) ||
        geometry.indirect ||
        geometry.drawRange.start ||
        Number.isFinite(geometry.drawRange.count) ||
        mesh.material.stencilWrite
      ) {
        complete = false
        continue
      }
      view ??= draw.slice(0, 16)
      if (view.some((value, index) => value !== draw[index])) {
        complete = false
        continue
      }
      const grid = rigid.inputs.vertexGrid ?? rigid.inputs.pixelGrid
      if (grid instanceof Float32Array)
        padding = Math.max(padding, 1 + width / Math.max(grid[0]!, 1), 1 + height / Math.max(grid[1]!, 1))
      const source = rigid.vertices
      let local = boxes.get(source)
      if (!local) {
        local = new Box3().setFromBufferAttribute(geometry.getAttribute('position'))
        boxes.set(source, local)
      }
      const columns = geometry.getAttribute('columnX')
      const count = columns?.count ?? 1
      const vertices = geometry.index ? -geometry.index.count : geometry.getAttribute('position').count
      submissions.push({ mesh, first: poses.length, count })
      const model = new Matrix4()
      const world = !columns && !geometry.hasAttribute('weights')
      if (!columns && !world) model.fromArray(draw, figureOffset.model)
      for (let index = 0; index < count; index++) {
        if (columns) instanceMatrix(geometry, index, model)
        poses.push({ source, elements: world ? Array.from(draw) : model.elements.slice() })
        box.copy(local).applyMatrix4(model)
        const { min, max } = box
        values.push(min.x, min.y, min.z, vertices, max.x, max.y, max.z, index)
      }
    }
    const data = new Float32Array(header + stride * poses.length)
    const prior = previous
    previous = view && { camera: camera.slice(), view, poses, complete, width, height, padding }
    if (view) {
      const same =
        prior &&
        prior.width === width &&
        prior.height === height &&
        camera.every((value, index) => value === prior.camera[index])
      // Temporal jitter moves sample locations even when the camera is stationary.
      const stable =
        same &&
        complete &&
        prior.complete &&
        view.every((value, index) => value === prior.view[index]) &&
        prior.padding === padding &&
        poses.length === prior.poses.length &&
        poses.every(({ source, elements }, index) => {
          const old = prior.poses[index]!
          return source === old.source && elements.every((value, slot) => value === old.elements[slot])
        })
      data.set(view)
      // A changed view passes everything. Moving geometry can still use the current frustum.
      data.set([width, height, !same ? 0 : stable ? 2 : 1, padding], 16)
      data.set(values, header)
    }
    return { data, submissions, count: poses.length }
  }
}
