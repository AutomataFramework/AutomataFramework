/**
 * Read a browser asset before starting a game.
 * @param path - Asset URL to fetch.
 */
export const readAsset = (path: string) => fetch(path)
// `@automataframework/shell`: the screens around a game, drawn from its content files. Formats may change.
export { browserHost } from './platform/browser.ts'
export { startGame } from './start/start.ts'
export type { ShellExtension, HudPiece, Overlay } from './host/extensions.ts'
export type { StartOptions } from './start/start.ts'
export { selectSchema, selectSchemaWith } from './formats/game-formats.ts'
export type { SelectFile } from './formats/game-formats.ts'
export {
  creditsSchema,
  flowSchema,
  hudSchema,
  showSchema,
  screenSchema,
  themeSchema,
} from './formats/screen-schemas.ts'
export type { Credits, Flow, Hud, NineSlice, Show, Screen, Theme } from './formats/screen-schemas.ts'
export { hudSchemaWith } from './formats/screen-schemas.ts'
export { playerColours, softLook } from './theme/default.ts'
export type { Settings } from './settings/settings.ts'
export { events } from './events/bus.ts'
export type { Events, ShellEvents } from './events/bus.ts'
