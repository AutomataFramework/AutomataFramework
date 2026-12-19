import type { Feedback } from '@automataframework/core'
import type { Settings } from '../settings/settings.ts'

export function rumblePad(
  pad: Gamepad | undefined,
  items: Feedback[],
  settings: Pick<Settings, 'buzz' | 'rumbleStrength'>,
): void {
  const motor = pad?.vibrationActuator
  if (!motor?.playEffect || !settings.buzz || !settings.rumbleStrength) return
  for (const item of items) {
    if (item.type !== 'rumble') continue
    const strength = (item.strength * settings.rumbleStrength) / 100
    // A pad may disconnect between polling and the browser starting the effect.
    void motor
      .playEffect('dual-rumble', {
        duration: item.milliseconds,
        strongMagnitude: strength,
        weakMagnitude: strength,
      })
      .catch(() => {})
  }
}
