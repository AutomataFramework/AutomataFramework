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

const absoluteAsset =
  /(?:\b(?:from|import)\s+|\b(?:fetch|import|importScripts|new\s+URL)\(\s*|["'](?:path|src|file)["']\s*:\s*)["'](?:\/|[a-z]:[\\/]|file:|https?:\/\/)/i
const absoluteMarkup = /(?:\b(?:src|srcset|poster|action)\s*=\s*|\burl\(\s*)["']?(?:\/|[a-z]:[\\/]|file:|https?:\/\/)/i
const absoluteLink = /(?:\bhref\s*=\s*["']?|["'](?:href|url)["']\s*:\s*["'])(?:\/|[a-z]:[\\/]|file:)/i

export function checkRelative(path: string, bytes: Uint8Array) {
  if (!/\.(?:html?|css|[cm]?js|svg|json|webmanifest|xml|txt)$/i.test(path)) return
  const text = new TextDecoder().decode(bytes)
  const markup = /\.(?:html?|css|svg|xml)$/i.test(path)
  const found = absoluteAsset.exec(text) ?? absoluteLink.exec(text) ?? (markup && absoluteMarkup.exec(text))
  if (found) throw Error(path + ' uses an absolute path (' + found[0] + '). Use a relative path for itch.')
}
