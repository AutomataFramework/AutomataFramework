import type { Has } from '../device/device.ts'
import type { deviceWhens } from '../formats/formats.ts'

const devices: Record<(typeof deviceWhens)[number], keyof Has> = {
  'has-pad': 'pad',
  'has-touch': 'touch',
  'has-keys': 'keys',
}

/** Whether a part whose `when` follows a device shows now, or undefined for any other `when` (it has its own rule). */
export function deviceShows(when: string | undefined, has: Has): boolean | undefined {
  const name = devices[when as keyof typeof devices]
  return name === undefined ? undefined : has[name]
}
