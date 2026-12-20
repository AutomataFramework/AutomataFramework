import type { Heard, Vector2D, Place } from '@automataframework/core'
import type { Cue } from '../ring-layout/layout.ts'
export function heardSounds() {
  const active = new Map<string, { sound: Heard; until: number }>()
  return (
    items: Heard[],
    point: Vector2D & { project?: (place: Place) => Vector2D },
    now: number,
    t: (name: string, inputs?: Record<string, unknown>) => string,
    say: (words: string) => void,
  ) => {
    for (const [key, item] of active) if (item.until <= now) active.delete(key)
    const angle = (sound: Heard) => {
      if (sound.bearing !== undefined) return sound.bearing
      if (sound.position3D || 'z' in point) {
        const delta = point.project?.(sound.position3D ?? sound.position2D)
        return delta ? Math.atan2(delta.y, delta.x) : 0
      }
      return Math.atan2(sound.position2D.y - point.y, sound.position2D.x - point.x) - (sound.facing ?? 0)
    }
    const liftOf = (sound: Heard) => (sound.lift ? t(sound.lift === 'above' ? 'soundAbove' : 'soundBelow') : '')
    const spoken = []
    for (const sound of items) {
      const a = angle(sound)
      const horizontal = Math.abs(Math.cos(a)) > 0.38 ? t(Math.cos(a) > 0 ? 'sideRight' : 'sideLeft') : ''
      const vertical =
        Math.abs(Math.sin(a)) > 0.38
          ? t(
              sound.facing === undefined
                ? Math.sin(a) > 0
                  ? 'sideDown'
                  : 'sideUp'
                : Math.sin(a) > 0
                  ? 'sideBehind'
                  : 'sideAhead',
            )
          : ''
      const side = horizontal && vertical ? t('sideTwo', { a: vertical, b: horizontal }) : horizontal || vertical
      const key = JSON.stringify([sound.mark, side])
      if (!active.has(key)) {
        const lift = liftOf(sound)
        const details = [side, lift, sound.near ? t('soundClose') : ''].filter(Boolean).join(', ')
        spoken.push(t('soundFrom', { name: t(sound.mark), side: details }))
      }
      active.set(key, { sound, until: now + sound.seconds * 1000 })
    }
    if (spoken.length) say(spoken.join('. '))
    const cues: Cue[] = Array.from(active.values(), ({ sound }) => ({
      ...sound,
      name: sound.bearing !== undefined && sound.lift ? [t(sound.mark), liftOf(sound)].join(', ') : t(sound.mark),
      angle: angle(sound),
    }))
    return { cues, delay: Math.min(...Array.from(active.values(), (item) => item.until - now)) + 1 }
  }
}
