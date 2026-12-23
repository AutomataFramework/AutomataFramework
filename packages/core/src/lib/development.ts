export const mode = (globalThis as { process?: { env: { NODE_ENV?: string } } }).process?.env.NODE_ENV
const environment = (import.meta as { env?: { DEV?: boolean; MODE?: string } }).env
export const checking =
  mode === 'test' || mode === 'development' || environment?.DEV === true || environment?.MODE === 'test'
