import { secondsFromTicks } from '@automataframework/core'
import type { Finding } from '../report.ts'
import type { Pack } from './pack.ts'

type Attempt = Pack['attempts'][number]

function clearRate(entries: Attempt[]) {
  const finished = entries.filter((entry) => entry.end.outcome !== null)
  return finished.length ? finished.filter((entry) => entry.end.outcome === 'win').length / finished.length : null
}

export function signals(packs: Pack[]) {
  const attempts = packs.flatMap((pack) => pack.attempts)
  const losses = attempts.filter((entry) => entry.end.outcome === 'lose')
  const delays = losses
    .map((entry) => entry.signals.restartMilliseconds)
    .filter((time) => time !== null)
    .toSorted((left, right) => left - right)
  const middle = Math.floor(delays.length / 2)
  const medianRestartMilliseconds = delays.length ? (delays[middle]! + delays.at(-middle - 1)!) / 2 : null
  const quitShare = losses.length ? losses.filter((entry) => entry.signals.quit).length / losses.length : null
  const firstClearRate = clearRate(packs.flatMap((pack) => pack.attempts.slice(0, 1)))
  const retryClearRate = clearRate(packs.flatMap((pack) => pack.attempts.slice(1)))
  const paused = new Map<number, number>()
  let pauses = 0
  let ticksPlayed = 0
  for (const pack of packs) {
    const ticks = new Set<number>()
    for (const entry of pack.attempts) {
      ticksPlayed += entry.runs?.reduce((sum, [duration]) => sum + duration, 0) ?? entry.end.tick
      pauses += entry.signals.confusionPauses.length
      for (const pause of entry.signals.confusionPauses) ticks.add(pause.tick)
    }
    for (const tick of ticks) paused.set(tick, (paused.get(tick) ?? 0) + 1)
  }
  const seconds = secondsFromTicks(ticksPlayed)
  const pausesPerMinute = seconds ? (pauses * 60) / seconds : 0
  const findings: Finding[] = []
  const warn = (id: string, evidence: Finding['evidence'], fix: string, tick?: number) =>
    findings.push({ test: 'humans', id, level: 'warn', evidence, fix, ...(tick !== undefined && { tick }) })
  if (medianRestartMilliseconds !== null && medianRestartMilliseconds > 2500)
    warn('slow-to-retry', { medianRestartMilliseconds }, 'Shorten the wait before a retry.')
  if (quitShare !== null && quitShare > 0.4)
    findings.push({
      test: 'humans',
      id: 'quit-after-death',
      level: 'fail',
      evidence: { quitShare, losses: losses.length },
      fix: 'Review the deaths and make the retry easy to find.',
    })
  for (const [tick, count] of paused)
    if (count >= 3) warn('confusion-spot', { tick, packs: count }, 'Clarify the next action at this tick.', tick)
  if (packs.length >= 10 && firstClearRate !== null && retryClearRate !== null && retryClearRate <= firstClearRate)
    warn('no-learning', { firstClearRate, retryClearRate }, 'Show what to change on the next attempt.')
  const humans = {
    packs: packs.length,
    attempts: attempts.length,
    losses: losses.length,
    medianRestartMilliseconds,
    quitShare,
    pausesPerMinute,
    firstClearRate,
    retryClearRate,
  }
  return { humans, findings, ticksPlayed, seconds }
}
