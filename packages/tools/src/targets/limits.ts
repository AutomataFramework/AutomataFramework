import type { ExportFile, ExportLimits } from '../lib/tool-module.ts'

export const itchLimits = {
  files: 1000,
  totalMegabytes: 500,
  fileMegabytes: 200,
  pathCharacters: 240,
  source: { url: 'https://itch.io/docs/creators/html5', date: '2026-12-26' },
}

function within(name: string, actual: number, limit: number | undefined) {
  if (limit !== undefined && actual > limit) throw Error(name + ': ' + actual + ' exceeds ' + limit + '.')
}
const byteLimit = (megabytes: number | undefined) => (megabytes === undefined ? undefined : megabytes * 1_000_000)

export function checkLimits(files: readonly ExportFile[], limits: ExportLimits) {
  within('File count', files.length, limits.files)
  within(
    'Total bytes',
    files.reduce((sum, file) => sum + file.bytes, 0),
    byteLimit(limits.totalMegabytes),
  )
  for (const file of files) {
    within(file.path + ' bytes', file.bytes, byteLimit(limits.fileMegabytes))
    within(file.path + ' characters', [...file.path].length, limits.pathCharacters)
  }
}

const absolute =
  /(?:\b(?:src|srcset|href|poster|action)\s*=\s*|\b(?:url|fetch|import|importScripts|new\s+URL)\(\s*|\bfrom\s*|["'](?:path|src|href|url|file)["']\s*:\s*)["']?(?:\/|[a-z]:[\\/]|file:|https?:\/\/)/i

export function checkRelative(path: string, bytes: Uint8Array) {
  if (!/\.(?:html?|css|[cm]?js|svg|json|webmanifest|xml|txt)$/i.test(path)) return
  const found = absolute.exec(new TextDecoder().decode(bytes))
  if (found) throw Error(path + ' uses an absolute path (' + found[0] + '). Use a relative path for itch.')
}
