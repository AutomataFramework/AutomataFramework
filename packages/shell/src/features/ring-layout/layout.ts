import type { Heard } from '@automataframework/core'
export type Cue = Heard & { angle: number; name: string }
import { badge, box, clear, findTag, type Stage, type Box } from '../ring-room/room.ts'
export function arrange(stage: Stage, sounds: Cue[], radius = stage.radius) {
  const { bounds, controls, x, y, size, more } = stage
  const blocked = [...controls, box(x, y, 80)]
  const ink: Box[] = []
  const marks = []
  const extra: Cue[] = []
  const free = (area: Box) =>
    area.left >= bounds.left + 6 &&
    area.top >= bounds.top + 6 &&
    area.right <= bounds.right - 6 &&
    area.bottom <= bounds.bottom - 6 &&
    blocked.every((other) => clear(area, other)) &&
    ink.every((other) => clear(area, other, 6))
  const order = sounds.toSorted((a, b) => Number(!!b.danger) - Number(!!a.danger) || b.gain - a.gain)
  const ahead = order.some((item) => item.facing !== undefined)
  const bar = box(x, Math.max(bounds.top + 10, y - radius - size / 2 - 22), 40, 6)
  if (ahead) blocked.push(bar)
  for (const cue of order) {
    const { angle, gain, danger } = cue
    const length = Math.max(danger ? 9 : 4, Math.round(stage.radius * (gain > 0.66 ? 0.32 : gain > 0.33 ? 0.2 : 0.1)))
    const place = (a: number) => badge(x, y, a, radius, size, length, free)
    let spot: ReturnType<typeof badge> = marks.length < 4 ? place(angle) : undefined
    if (!spot && marks.length === 0) {
      // When the player stands against a wall, use the closest clear bearing.
      for (let step = 1; step <= 24 && !spot; step++) {
        const turn = (step * Math.PI) / 24
        spot = place(angle + turn) ?? place(angle - turn)
      }
    }
    if (spot) {
      ink.push(spot.area)
      marks.push({ ...spot, cue, count: 0, name: cue.name, loudest: gain, tag: undefined as Box | undefined })
    } else extra.push(cue)
  }
  if (!marks.length) return
  for (const cue of extra) {
    const distance = (angle: number) => Math.cos(angle - cue.angle)
    const nearest = marks.reduce((a, b) => (distance(a.angle) > distance(b.angle) ? a : b))
    nearest.count++
    if (cue.gain > nearest.loudest) {
      nearest.name = cue.name
      nearest.loudest = cue.gain
    }
  }
  for (const mark of marks.toSorted(
    (a, b) =>
      Number(!!b.cue.danger) - Number(!!a.cue.danger) ||
      Number(!!b.count) - Number(!!a.count) ||
      Number(b.cue.near) - Number(a.cue.near),
  )) {
    if (mark.count) mark.name = more(mark.name, mark.count)
    mark.tag = findTag(stage, mark, (tag) => free(tag) && ink.every((other) => clear(tag, other)))
    if (mark.tag) ink.push(mark.tag)
    if (mark.count && !mark.tag) return
  }
  if (ahead) ink.push(bar)
  const circle = box(x, y, radius * 2)
  const guide =
    circle.left >= bounds.left + 6 &&
    circle.right <= bounds.right - 6 &&
    circle.top >= bounds.top + 6 &&
    circle.bottom <= bounds.bottom - 6 &&
    controls.every((control) => clear(circle, control))
      ? circle
      : undefined
  return { marks, ink, guide, bar: ahead ? bar : undefined, radius }
}

export function layouts(stage: Stage, cues: Cue[]) {
  let full = arrange(stage, cues)
  if (!full && cues.length > 1) {
    const loudest = cues.reduce((a, b) => (a.gain > b.gain ? a : b))
    const danger = cues.find((cue) => cue.danger)
    const name = stage.more(loudest.name, cues.length - 1)
    full = arrange(stage, [{ ...(danger ?? loudest), name }])
    if (full?.marks[0]?.tag) full.marks[0].count = cues.length - 1
    else full = undefined
  }
  if (!full) {
    return { full, small: undefined }
  }
  const small = arrange(stage, cues, stage.radius - 14)
  const fits =
    small &&
    small.marks.length === full.marks.length &&
    full.marks.every((m, i) => {
      const other = small.marks[i]!
      return (
        m.cue === other.cue &&
        m.name === other.name &&
        m.angle === other.angle &&
        (!m.tag || other.tag) &&
        m.wings.every((side) => other.wings.includes(side))
      )
    })
  return { full, small: fits ? small : undefined }
}
