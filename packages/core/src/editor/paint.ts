import { add3D, subtract3D, scale3D, cross3D, normalize3D, type Vector3D } from '../numbers/vector-3d.ts'
import type { Place } from '../view/stage.ts'
import type { OverlayScene, OverlayTargets, Project } from './types.ts'
const point = (value: Place): Vector3D => ('z' in value ? value : { ...value, z: 0 })

export function paintMarks(
  context: CanvasRenderingContext2D,
  area: { width: number; height: number },
  project: Project,
  marks: OverlayScene['marks'],
  targets?: OverlayTargets,
) {
  function segment(from: Place, to: Place) {
    const a = project(from),
      b = project(to)
    context.moveTo(a.x, a.y)
    context.lineTo(b.x, b.y)
  }
  for (const mark of marks) {
    context.lineWidth = mark.type === 'line' ? mark.width : 1
    context.strokeStyle = context.fillStyle = mark.colour
    context.globalAlpha = 1
    if (mark.type === 'outline') {
      if (!targets) continue
      const { width, height, owner, find } = targets
      const id = find(mark.thing)
      if (!(id > 0)) continue
      const across = area.width / width,
        down = area.height / height
      for (let index = 0; index < owner.length; index++) {
        if (owner[index] !== id) continue
        const x = index % width,
          y = Math.floor(index / width)
        if (
          !x ||
          x === width - 1 ||
          owner[index - 1] !== id ||
          owner[index + 1] !== id ||
          owner[index - width] !== id ||
          owner[index + width] !== id
        )
          context.fillRect(x * across, y * down, Math.max(1, across), Math.max(1, down))
      }
      continue
    }
    const anchor = project(
      mark.type === 'line'
        ? mark.from
        : mark.type === 'box'
          ? mark.low
          : mark.type === 'ring'
            ? mark.centre
            : mark.type === 'label'
              ? mark.at
              : mark.tip,
    )
    if (targets && anchor.depth !== undefined && mark.behind !== 'onTop') {
      const x = Math.floor((anchor.x * targets.width) / area.width),
        y = Math.floor((anchor.y * targets.height) / area.height)
      if (anchor.depth > (targets.depth[y * targets.width + x] ?? 1) + 0.0001) {
        if (mark.behind === 'hidden') continue
        context.globalAlpha = 0.25
      }
    }
    context.beginPath()
    if (mark.type === 'label') context.fillText(mark.text, anchor.x, anchor.y)
    else if (mark.type === 'line') segment(mark.from, mark.to)
    else if (mark.type === 'box') {
      const low = point(mark.low),
        high = point(mark.high),
        centre = scale3D(add3D(low, high), 0.5)
      const corner = (index: number) => {
        const vertex = { x: index & 1 ? high.x : low.x, y: index & 2 ? high.y : low.y, z: index & 4 ? high.z : low.z }
        const rotation = mark.turn
        if (!rotation) return vertex
        const twice = scale3D(cross3D(rotation, subtract3D(vertex, centre)), 2)
        return add3D(vertex, add3D(scale3D(twice, rotation.w), cross3D(rotation, twice)))
      }
      for (let index = 0; index < 8; index++)
        for (const bit of [1, 2, 4]) if (!(index & bit)) segment(corner(index), corner(index | bit))
    } else {
      const ring = mark.type === 'ring'
      const normal = normalize3D(ring ? (mark.facing ?? { x: 0, y: 0, z: 1 }) : point(mark.direction))
      const centre = ring ? point(mark.centre) : add3D(point(mark.tip), scale3D(normal, mark.length))
      const radius = ring ? mark.radius : mark.length * Math.tan(mark.angle / 2)
      const across = normalize3D(
        cross3D(normal, Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }),
      )
      const up = cross3D(normal, across)
      const edge = (angle: number) =>
        add3D(centre, add3D(scale3D(across, radius * Math.cos(angle)), scale3D(up, radius * Math.sin(angle))))
      for (let index = 0; index < 48; index++) {
        const start = edge((index * Math.PI) / 24)
        segment(start, edge(((index + 1) * Math.PI) / 24))
        if (!ring && index % 12 === 0) segment(mark.tip, start)
      }
    }
    context.stroke()
  }
}
