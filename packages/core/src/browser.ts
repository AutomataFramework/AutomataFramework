// `@automataframework/core/browser`: the parts that need a browser. The main entry never imports this file.
export { createAudio } from './audio/audio.ts'
export type { AudioState } from './audio/audio.ts'
export { readInputs } from './input-devices/read.ts'
export type { InputEnv } from './input-devices/read.ts'
export { startLoop } from './input/loop.ts'
export type { LoopEnv } from './input/loop.ts'
export { browserStore } from './saves/store.ts'
export { takeCues } from './requests/cues.ts'
