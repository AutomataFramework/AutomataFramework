import type { Heard, Vector2D } from '@automataframework/core'
import type { Cue } from '../ring-layout/layout.ts'
export function heardSounds() {
  const active = new Map<string, { sound: Heard; until: number }>()
  return (
    items: Heard[],
    point: Vector2D,
    now: number,
    t: (name: string, inputs?: Record<string, unknown>) => string,
    say: (words: string) => void,
  ) => {
    for (const [key, item] of active) if (item.until <= now) active.delete(key)
    const angle = (s: Heard) => Math.atan2(s.position2D.y - point.y, s.position2D.x - point.x) - (s.facing ?? 0)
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
        const lift = sound.lift ? t(sound.lift === 'above' ? 'soundAbove' : 'soundBelow') : ''
        const details = [side, lift, sound.near ? t('soundClose') : ''].filter(Boolean).join(', ')
        spoken.push(t('soundFrom', { name: t(sound.mark), side: details }))
      }
      active.set(key, { sound, until: now + sound.seconds * 1000 })
    }
    if (spoken.length) say(spoken.join('. '))
    const cues: Cue[] = Array.from(active.values(), ({ sound }) => ({
      ...sound,
      name: t(sound.mark),
      angle: angle(sound),
    }))
    return { cues, delay: Math.min(...Array.from(active.values(), (item) => item.until - now)) + 1 }
  }
}
