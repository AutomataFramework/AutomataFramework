// Build-time file operations. The browser-safe pipeline lives in the pixels entry.
export { decodePng, encodePng } from './lib/png.ts'
export { clean, UNFAKE } from './make/clean/clean.ts'
export { DUEL, DUEL_SOURCE } from './make/duel.ts'
export { toPalette, type Picture } from './make/palette.ts'
export { type Sidecar, sidecarProblems } from './make/sidecar.ts'
export { MONTH_CAP, monthSpend, type LedgerLine } from './make/ledger.ts'
export { MODELS } from './make/models.ts'
export { type Brief, makeArt, reviewArt } from './make/make.ts'
