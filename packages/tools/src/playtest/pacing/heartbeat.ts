import { clamp, distance2D, ticksFromSeconds, ticksPerSecond } from '@automataframework/core'
import type { Beat, Frame } from '../observe.ts'

export type Window = {
  startTick: number
  beatLoad: number
  changes: number
  inputEdges: number
  responseTicks: number | null
  pulse: number
}

export function median(values: number[]) {
  if (!values.length) return null
  const sorted = values.toSorted((left, right) => left - right)
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.floor(sorted.length / 2)]!) / 2
}

function weight({ channel, strength }: Beat) {
  if (channel === 'flash' || channel === 'shake') return strength ?? 1
  return { death: 3, hit: 2, sign: 0.5, tip: 0.5, sound: 0.3, kick: 0, rumble: 0, line: 0, popup: 0, buzz: 0 }[channel]
}

function edges(frame: Frame, previous?: Frame) {
  const input = frame.inputs[0]
  if (!input) return 0
  const prior = previous?.inputs[0]
  let count = input.down.filter((button) => !prior?.down.includes(button)).length
  for (const [id, [x, y]] of Object.entries(input.sticks)) {
    const before = prior?.sticks[id]
    if (!before?.some(Boolean) && distance2D({ x, y }, { x: 0, y: 0 }) > 0) count++
  }
  return count
}

const width = 5
export function heartbeat(frames: Frame[]) {
  const windows: Window[] = []
  const responses: number[] = []
  let unanswered = 0
  let next: number | undefined
  const samples = frames.map((frame, index) => ({ count: edges(frame, frames[index - 1]), delays: [] as number[] }))
  for (let index = frames.length - 1; index >= 0; index--) {
    const { tick, beats, changes } = frames[index]!
    if (beats.length || changes) next = tick
    const sample = samples[index]!
    if (next === undefined || next - tick > 30) unanswered += sample.count
    if (next !== undefined) {
      sample.delays = Array(sample.count).fill(next - tick)
      responses.push(...sample.delays)
    }
  }
  const size = ticksFromSeconds(width)
  for (let start = 0; start + size <= frames.length; start += ticksPerSecond) {
    let beatLoad = 0
    let changes = 0
    let inputEdges = 0
    const delays: number[] = []
    for (let index = start; index < start + size; index++) {
      const frame = frames[index]!
      for (const beat of frame.beats) beatLoad += weight(beat)
      changes += frame.changes
      inputEdges += samples[index]!.count
      delays.push(...samples[index]!.delays)
    }
    const pulse = clamp((beatLoad + 0.5 * changes) / 10, 0, 1)
    windows.push({
      startTick: frames[start]!.tick,
      beatLoad,
      changes,
      inputEdges,
      responseTicks: median(delays),
      pulse,
    })
  }
  return { windows, responses, unanswered, inputs: samples.reduce((sum, sample) => sum + sample.count, 0) }
}

export function stretches(windows: Window[], marks = new Map<Window, string>()) {
  const deadAir: { startTick: number; seconds: number; active: boolean }[] = []
  let quiet = 0
  let active = 0
  let covered = false
  let high = 0
  let low = 0
  let longest = 0
  let relentless = false
  let sinceBreak = 0
  for (const [index, window] of windows.entries()) {
    const { pulse, inputEdges } = window
    const next = windows[index + 1]
    function mark(seconds: number, label: string) {
      const start = index + width - seconds
      for (let position = start; position <= index; position++) marks.set(windows[position]!, label)
      return windows[start]!.startTick
    }
    quiet = pulse === 0 ? (quiet ? quiet + 1 : width) : 0
    active = pulse === 0 && inputEdges > 0 ? (active ? active + 1 : width) : 0
    if (active >= 10 && (next?.pulse !== 0 || !next.inputEdges)) {
      deadAir.push({ startTick: mark(active, 'dead-air'), seconds: active, active: true })
      covered = true
    }
    if (next?.pulse !== 0) {
      if (quiet >= 15 && !covered) deadAir.push({ startTick: mark(quiet, 'dead-air'), seconds: quiet, active: false })
      covered = false
    }
    high = pulse >= 0.8 ? (high ? high + 1 : width) : 0
    low = pulse <= 0.3 ? low + 1 : 0
    if (high >= 30 && (!next || next.pulse < 0.8)) {
      mark(high, 'relentless')
      relentless = true
    }
    sinceBreak = low >= 3 ? 0 : sinceBreak ? sinceBreak + 1 : width
    if (!low) longest = Math.max(longest, sinceBreak)
  }
  return { deadAir, longest, relentless }
}
