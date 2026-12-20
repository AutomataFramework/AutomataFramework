import { clamp } from '@automataframework/core'
import { box, clear, findTag, type Stage, type Box } from '../ring-room/room.ts'
import { disc, fits, outsideArc, pieces, type Mark, type Cue } from '../ring-wings/wings.ts'
export function label(stage: Stage, marks: Mark[], mark: Mark, bar?: Box) {
  const others = marks.filter((m) => m !== mark).flatMap(pieces)
  if (bar) others.push(bar)
  const free = (tag: Box) => fits(stage, tag) && outsideArc(stage, tag) && others.every((part) => clear(tag, part))
  const wings = mark.wings
  for (const keep of [wings, ...(wings.length > 1 ? wings.map((wing) => [wing]) : [])]) {
    mark.wings = keep
    const ink = pieces(mark)
    mark.tag = findTag(stage, mark, (tag) => free(tag) && ink.every((part) => clear(tag, part)))
    if (mark.tag) return
  }
  mark.wings = wings
}
export function ahead(stage: Stage, radius: number) {
  const { bounds, x, y, size } = stage
  const middle = clamp(x, bounds.left + 26, bounds.right - 26)
  const top = Math.max(bounds.top + 10, y - radius - size / 2 - 22)
  const bar = box(middle, top, 40, 6)
  if (fits(stage, bar)) return bar
  for (const control of stage.controls) {
    const below = box(middle, control.bottom + 11, 40, 6)
    if (below.bottom < y - 48.5 && fits(stage, below)) return below
  }
  for (const shift of [-72, 72, -112, 112]) {
    const beside = box(middle + shift, top, 40, 6)
    if (fits(stage, beside)) return beside
  }
  return bar
}
export function groupedRing(stage: Stage, cues: Cue[]) {
  const { bounds, size, radius } = stage
  const loudest = cues.reduce((a, b) => (a.gain > b.gain ? a : b))
  const cue = cues.find((one) => one.danger) ?? loudest
  // Translate the ring to fit a wall or a corner without ever changing its bearing.
  const margin = size / 2 + 22
  const dx = radius * Math.cos(cue.angle),
    dy = radius * Math.sin(cue.angle)
  const x = clamp(stage.x + dx, bounds.left + margin, bounds.right - margin)
  const y = clamp(stage.y + dy, bounds.top + margin, bounds.bottom - margin)
  const candidates = [{ x, y }]
  const step = size + 16
  for (let row = bounds.top + margin; row <= bounds.bottom - margin; row += step)
    for (let column = bounds.left + margin; column <= bounds.right - margin; column += step)
      candidates.push({ x: column, y: row })
  const distance = (point: { x: number; y: number }) => (point.x - x) ** 2 + (point.y - y) ** 2
  candidates.sort((a, b) => distance(a) - distance(b))
  function place(cx: number, cy: number, side: number) {
    const mark = disc({ ...stage, x: cx - dx, y: cy - dy }, cue, radius)
    if (cues.length > 1) mark.parts.push(box(cx + size / 2 - 3, cy + size / 2 - 3, 18))
    const end = size / 2 + 5
    mark.wings.push({
      side,
      length: 9,
      ink: [box(cx - side * Math.sin(cue.angle) * end, cy + side * Math.cos(cue.angle) * end, 22)],
    })
    return mark
  }
  let mark = place(x, y, 1)
  search: for (const point of candidates) {
    for (const side of [1, -1]) {
      const option = place(point.x, point.y, side)
      if (pieces(option).every((part) => fits(stage, part) && outsideArc(stage, part))) {
        mark = option
        break search
      }
    }
  }
  const bar = cues.some((one) => one.facing !== undefined) ? ahead(stage, radius) : undefined
  if (cues.length > 1) {
    mark.count = cues.length - 1
    mark.name = stage.more(loudest.name, mark.count)
    label(stage, [mark], mark, bar)
    if (!mark.tag) {
      const { width, height } = stage.measure(mark.name)
      mark.tag = box(
        (bounds.left + bounds.right) / 2,
        mark.cy > stage.y ? bounds.top + height / 2 + 6 : bounds.bottom - height / 2 - 6,
        width,
        height,
      )
    }
  }
  return { marks: [mark], ink: [...pieces(mark), ...(bar ? [bar] : [])], guide: undefined, bar, radius }
}
