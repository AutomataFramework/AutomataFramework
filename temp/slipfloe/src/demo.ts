// The preview has no room server, so the first tab of a browser to open hosts the rooms for the others.
import { hostSameBrowser } from '@automataframework/rooms/same-browser'

void navigator.locks.request('slipfloe-rooms', () => {
  hostSameBrowser()
  return new Promise<never>(() => {})
})
await import('./main.ts')
