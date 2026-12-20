// `@automataframework/shell`: the screens around a game, drawn from its content files. Formats may change.
export { startGame } from './features/start/start.ts'
export type { ShellExtension, HudPiece, Overlay } from './features/host/extensions.ts'
export type { StartOptions } from './features/start/start.ts'
export { selectSchema, selectSchemaWith } from './features/game-formats/formats.ts'
export type { SelectFile } from './features/game-formats/formats.ts'
export {
  creditsSchema,
  flowSchema,
  hudSchema,
  showSchema,
  screenSchema,
  themeSchema,
} from './features/formats/formats.ts'
export type { Credits, Flow, Hud, Show, Screen, Theme } from './features/formats/formats.ts'
export { hudSchemaWith } from './features/formats/formats.ts'
export { playerColours, softLook } from './features/theme/default.ts'
export type { Settings } from './features/settings/settings.ts'
export { events } from './features/bus/bus.ts'
export type { Events, ShellEvents } from './features/bus/bus.ts'
