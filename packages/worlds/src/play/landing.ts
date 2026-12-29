import { Events, type FeelEntry } from '@automataframework/core'

/** Feel rows for capsule landings. A hard landing shakes and kicks the camera downward. */
export const landingFeelEntries: readonly FeelEntry[] = Object.freeze([
  Object.freeze({
    id: 'hard-landing',
    event: Events.land.name,
    fromStrength: 0.5,
    scaleByStrength: true,
    camera: Object.freeze({ trauma: 0.4, kickPercent: 35 }),
    haptics: Object.freeze({ strength: 1, minimumStrength: 0.2, milliseconds: 200, phone: true }),
  }),
])
