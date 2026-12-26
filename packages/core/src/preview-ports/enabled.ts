import { checking } from '../lib/development.ts'

// Vite folds the branch at the game's build. Plain Node tests have no Vite environment.
export const inspecting = (import.meta as { env?: { DEV?: boolean } }).env?.DEV ?? checking
