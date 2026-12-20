import { box, clear, type Stage } from '../ring-room/room.ts'
import { disc, fits, growWings, pieces, type Mark, type Cue } from '../ring-wings/wings.ts'
import { ahead, groupedRing, label } from '../ring-fit/fit.ts'
export type { Cue }
export function arrange(stage: Stage, sounds: Cue[], radius = stage.radius) {
  const { x, y, size } = stage
  if (radius - size / 2 - 2 < 48.5) return
  const marks: Mark[] = []
  const order = sounds.toSorted((a, b) => Number(!!b.danger) - Number(!!a.danger) || b.gain - a.gain)
  const bar = order.some((item) => item.facing !== undefined) ? ahead(stage, radius) : undefined
  for (const cue of order) {
    const mark = disc(stage, cue, radius)
    if (
      mark.parts.every(
        (part) => fits(stage, part) && marks.every((other) => other.parts.every((area) => clear(area, part, 6))),
      )
    )
      marks.push(mark)
    if (marks.length === 4) break
  }
  growWings(stage, radius, marks)
  const active = marks.filter((mark) => mark.wings.length)
  if (!active.length) return
  for (const cue of order) {
    if (active.some((mark) => mark.cue === cue)) continue
    const distance = (mark: Mark) => Math.cos(mark.angle - cue.angle)
    const nearest = active.reduce((a, b) => (distance(a) > distance(b) ? a : b))
    if (!nearest.count) nearest.parts.push(box(nearest.cx + size / 2 - 3, nearest.cy + size / 2 - 3, 18))
    nearest.count++
    if (cue.gain > nearest.loudest) {
      nearest.name = cue.name
      nearest.loudest = cue.gain
    }
  }
  for (const mark of active.toSorted(
    (a, b) =>
      Number(!!b.cue.danger) - Number(!!a.cue.danger) ||
      Number(!!b.count) - Number(!!a.count) ||
      Number(b.cue.near) - Number(a.cue.near) ||
      b.loudest - a.loudest,
  )) {
    if (mark.count) mark.name = stage.more(mark.name, mark.count)
    label(stage, active, mark, bar)
    if (mark.count && !mark.tag) return
  }
  const circle = box(x, y, radius * 2)
  return {
    marks: active,
    ink: [...active.flatMap(pieces), ...(bar ? [bar] : [])],
    guide: fits(stage, circle) ? circle : undefined,
    bar,
    radius,
  }
}
export function layouts(stage: Stage, cues: Cue[]) {
  if (!cues.length)
    return {
      full: { marks: [] as Mark[], ink: [], guide: undefined, bar: undefined, radius: stage.radius },
      small: undefined,
    }
  let full = arrange(stage, cues)
  const bearings = new Set(cues.map((cue) => cue.angle))
  for (
    let r = (full?.radius ?? stage.radius) - 4;
    r >= stage.size / 2 + 50.5 && (!full || full.marks.length < Math.min(4, bearings.size));
    r -= 4
  ) {
    const candidate = arrange(stage, cues, r)
    if (candidate && (!full || candidate.marks.length > full.marks.length)) full = candidate
  }
  if (full?.bar) {
    const room = stage.y - full.bar.bottom - stage.size / 2 - 6
    if (room < full.radius && room >= stage.size / 2 + 50.5) {
      const below = arrange(stage, cues, room)
      if (below && below.marks.length >= full.marks.length) full = below
    }
  }
  if (!full) return { full: groupedRing(stage, cues), small: undefined }
  const small = arrange(stage, cues, full.radius - 14)
  const fitsSmall =
    small &&
    small.marks.length === full.marks.length &&
    full.marks.every((mark, i) => {
      const other = small.marks[i]!
      return (
        mark.cue === other.cue &&
        mark.name === other.name &&
        (!mark.tag || other.tag) &&
        mark.wings.every((wing) => other.wings.some((next) => next.side === wing.side && next.length === wing.length))
      )
    })
  return { full, small: fitsSmall ? small : undefined }
}
