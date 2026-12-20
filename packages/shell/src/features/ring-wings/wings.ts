import type { Heard } from '@automataframework/core'
import { box, clear, type Box, type Stage } from '../ring-room/room.ts'
export type Cue = Heard & { angle: number; name: string }
type Wing = { side: number; length: number; ink: Box[] }
export function disc(stage: Stage, cue: Cue, radius: number) {
  const { angle } = cue
  const cx = stage.x + radius * Math.cos(angle),
    cy = stage.y + radius * Math.sin(angle)
  const area = box(cx, cy, stage.size + (cue.danger ? 4 : 0))
  const parts = [area]
  if (cue.danger) parts.push(box(cx + stage.size / 2 - 3, cy - stage.size / 2 + 3, 18))
  return {
    cx,
    cy,
    angle,
    area,
    parts,
    cue,
    wings: [] as Wing[],
    name: cue.name,
    count: 0,
    loudest: cue.gain,
    tag: undefined as Box | undefined,
  }
}
export type Mark = ReturnType<typeof disc>
export function fits(stage: Stage, area: Box) {
  const { bounds, controls } = stage
  return (
    area.left >= bounds.left + 6 &&
    area.right <= bounds.right - 6 &&
    area.top >= bounds.top + 6 &&
    area.bottom <= bounds.bottom - 6 &&
    controls.every((other) => clear(area, other))
  )
}
export function outsideArc(stage: Stage, area: Box) {
  const dx = Math.max(0, area.left - stage.x, stage.x - area.right)
  const dy = Math.max(0, area.top - stage.y, stage.y - area.bottom)
  return dx * dx + dy * dy >= 48.5 ** 2
}
export function pieces(mark: Mark) {
  return [...mark.parts, ...mark.wings.flatMap((wing) => wing.ink), ...(mark.tag ? [mark.tag] : [])]
}
export function growWings(stage: Stage, radius: number, marks: Mark[]) {
  for (const mark of marks) {
    const {
      angle,
      cue: { danger, gain },
    } = mark
    const others = marks.filter((other) => other !== mark)
    const blocked = others.flatMap(pieces)
    const desired = Math.round(stage.radius * (gain > 0.66 ? 0.32 : gain > 0.33 ? 0.2 : 0.1))
    const floor = danger ? 9 : 4
    for (const side of [-1, 1]) {
      let limit = Math.max(floor, desired)
      for (const other of others) {
        const delta = (other.angle - angle) * side
        const span = Math.atan2(Math.sin(delta), Math.cos(delta))
        if (span <= 0) continue
        const available = radius * span - stage.size - 8
        const taken = other.wings.find((wing) => wing.side === -side)?.length
        const share = taken === undefined && !danger ? available / 2 : available - (taken ?? 0)
        limit = Math.min(limit, Math.floor(share))
      }
      const ink: Box[] = []
      let length = 0
      for (let n = 1; n <= limit; n++) {
        const distance = stage.size / 2 + n
        const x = mark.cx - side * Math.sin(angle) * distance,
          y = mark.cy + side * Math.cos(angle) * distance
        const part = box(x, y, danger && n === 4 ? 20 : 9)
        if (!fits(stage, part) || blocked.some((other) => !clear(part, other, 6))) break
        ink.push(part)
        length = n
      }
      if (length >= floor) mark.wings.push({ side, length, ink })
    }
  }
}
