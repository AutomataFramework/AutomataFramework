import { type Change, type FiredRule, clamp } from '@automataframework/core'

/** What the debug window shows, read fresh each frame. */
export type DebugRead = {
  split?: string | undefined
  fps: number
  lowest: number
  /** The longest single frame since the page warmed up, in milliseconds. */
  worstMs: number
  tick: number
  hash: string
  screen: string
  graphics: string
  sounds: number
  /** How many entities the game's world has, and how many have each named trait. */
  entities: number
  traits: [name: string, count: number][]
  /** Each group's time and each of its sets' times, in milliseconds, from the last time it ran ("update/move"). */
  groups: [group: string, ms: number][]
  sets: [groupAndSet: string, ms: number][]
  /** The game's own named timers (`timed`), in milliseconds, from the last time each ran. */
  timers: [name: string, ms: number][]
  /** The debug window's own speed, 1 at Normal. */
  speed: number
}

/** The Speed line's value: the speed as a whole percent, held between 1% and 10 times. */
export const speedPercent = (speed: number): number => clamp(Math.round(speed * 100), 1, 1000)

/** The lines the debug window shows, in order: the same text a test reads. */
export function debugLines(now: DebugRead): string[] {
  return [
    ...(now.speed === 1 ? [] : [`speed ${speedPercent(now.speed)}%`]),
    `fps ${Math.round(now.fps)} (lowest ${Math.round(now.lowest)}, worst frame ${Math.round(now.worstMs)} ms)`,
    `tick ${now.tick}`,
    `hash ${now.hash.slice(0, 12)}`,
    ...(now.split ? [now.split] : []),
    `screen ${now.screen}`,
    `graphics ${now.graphics}`,
    `sounds played ${now.sounds}`,
    `entities ${now.entities}`,
    ...(now.traits.length === 0 ? [] : [`things ${now.traits.map(([name, count]) => `${name} ${count}`).join(', ')}`]),
    ...timeLines(now),
    ...now.timers.map(([name, ms]) => `timer ${name} ${ms.toFixed(2)} ms`),
  ]
}

/** A change's row in the list of the last changes: when it last was, what changed, and how many times in a row. */
export const changeRow = (change: Change): string =>
  `tick ${change.tick}  ${change.key}${change.count > 1 ? `  (${change.count} times)` : ''}`

/** A value as text, cut to 160 characters so a big value cannot fill the window. */
function shown(value: unknown): string {
  const text = value === undefined ? 'missing' : JSON.stringify(value)
  return text.length > 160 ? `${text.slice(0, 157)}...` : text
}

/** The picked change's value before and after. */
export const changeDetail = (change: Change): string[] => [
  `before ${shown(change.before)}`,
  `after ${shown(change.after)}`,
]

/** One line a group, in the order they run, and a short line under it for each of its sets, so none is cut off. */
function timeLines(now: DebugRead): string[] {
  const lines: string[] = []
  for (const [group, ms] of now.groups.toSorted(([one], [other]) => runOrder(one) - runOrder(other))) {
    lines.push(`time ${group} ${ms.toFixed(2)} ms`)
    for (const [key, setMs] of now.sets)
      if (key.startsWith(`${group}/`)) lines.push(`  ${key.slice(group.length + 1)} ${setMs.toFixed(2)} ms`)
  }
  return lines
}

/** The groups in the order the framework runs them; a name it does not know goes last. */
const groupOrder = ['start', 'input', 'update', 'late', 'onPrepare', 'onDraw', 'draw']
const runOrder = (group: string): number => {
  const place = groupOrder.indexOf(group)
  return place === -1 ? groupOrder.length : place
}

export const ruleRow = (rule: FiredRule): string => `tick ${rule.tick}  ${rule.ruleId}  (${rule.trigger})`
