// Build-time file operations. The browser-safe pipeline lives in the pixels entry.
export { decodePng, encodePng } from './lib/png.ts'
export { clean, UNFAKE } from './features/clean/clean.ts'
export { DUEL, DUEL_SOURCE } from './features/palette/duel.ts'
export { toPalette, type Picture } from './features/palette/palette.ts'
export { type Sidecar, sidecarProblems } from './features/sidecar/sidecar.ts'
export { MONTH_CAP, monthSpend, type LedgerLine } from './features/make/ledger.ts'
export { MODELS } from './features/make/models.ts'
export { type Brief, makeArt, reviewArt } from './features/make/make.ts'
