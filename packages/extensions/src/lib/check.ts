import type { ListedFile, PlacedProblem, Manifest } from '@automataframework/core'
import type { FileIssue } from './file-issues.ts'
export function values<Value>(files: readonly ListedFile[], kind: string): Value[] {
  return files.filter((file) => file.kind === kind).map((file) => file.value as Value)
}
export function placed(file: ListedFile, issues: FileIssue[]): PlacedProblem[] {
  return issues.map(({ path, message, fix }) => ({
    file: file.path,
    path,
    message: '"' + path.join('.') + '" ' + message + '.',
    fix,
  }))
}
export function images(manifest: Manifest) {
  return new Set(manifest.assets.filter((asset) => asset.kind === 'image').map((asset) => asset.id))
}
export function hasId(file: ListedFile, field: string, id: unknown) {
  const entries = (file.value as Record<string, unknown>)[field]
  return Array.isArray(entries) && entries.some((entry) => entry?.id === id)
}
export function parameter(key: string, message: string, fix: string): PlacedProblem[] {
  return [{ file: '', path: ['params', key], message, fix }]
}
