import type { ZodType } from 'zod'
import { type ResourceUID, newUid } from '../fields/uid.ts'
import { isObject } from '../lib/json.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { manifestKind } from '../kinds/manifest.ts'
import { isNotes, messageNotes } from '../words/message-notes.ts'
import { stepForward } from '../world/versions.ts'

type Json = Readonly<Record<string, unknown>>
type Listed = Json & { id: string; kind: string; path: string }

/** The file in its kind's newest format. `undefined`: no step leads there, and a check of the file says why. */
function forward(kind: ContentKind | ZodType | undefined, file: Json): Json | undefined {
  if (!kind || !('schema' in kind)) return file
  if (typeof file.format !== 'number' || file.format > kind.format) return undefined
  const { file: newest, stuckAt } = stepForward(file, file.format, kind.format, kind.upgrades ?? {})
  return stuckAt === undefined && isObject(newest) ? newest : undefined
}

export const isListed = (row: unknown): row is Listed =>
  isObject(row) && typeof row.id === 'string' && typeof row.kind === 'string' && typeof row.path === 'string'
export const rowsOf = (list: unknown): unknown[] => (Array.isArray(list) ? list : [])

/** The lines that name a file come first and in one order. A manifest and an asset have fewer of them. */
function withUid({ format, id, uid: _uid, kind, ...rest }: Json, uid: ResourceUID): Json {
  return { ...(format !== undefined && { format }), id, uid, ...(kind !== undefined && { kind }), ...rest }
}

/**
 * Brings a game's files to the newest formats and gives a `uid` to each one that has none, in the file and in its row
 * of `automata.json`. `files` holds each file's data by its path; the result holds the changed files only. Pure: two
 * machines write equal files, and a second run changes nothing.
 * @param files - Content files keyed by path.
 * @param kinds - Content kinds or schemas by name.
 */
export function upgradeFiles(
  files: Readonly<Record<string, unknown>>,
  kinds: Readonly<Record<string, ContentKind | ZodType>>,
): Record<string, unknown> {
  const old = files['automata.json']
  const manifest = isObject(old) ? forward(manifestKind, old) : undefined
  if (!manifest || typeof manifest.id !== 'string') return {}
  const content = rowsOf(manifest.content)
  const assets = rowsOf(manifest.assets)
  const taken = new Set(
    [manifest, ...content, ...assets, ...Object.values(files)].flatMap((value) =>
      isObject(value) && typeof value.uid === 'string' ? [value.uid as ResourceUID] : [],
    ),
  )
  function uidOf(kind: string, id: string, ...known: unknown[]): ResourceUID {
    const uid = (known.find((value) => typeof value === 'string') as ResourceUID) ?? newUid(taken, kind, id)
    taken.add(uid)
    return uid
  }
  const upgraded: Record<string, unknown> = {}
  const uid = uidOf('manifest', manifest.id, manifest.uid)
  function contentRow(row: unknown): unknown {
    if (!isListed(row)) return row
    const kind = Object.hasOwn(kinds, row.kind) ? kinds[row.kind] : undefined
    const raw = files[row.path]
    const file = kind && 'schema' in kind && kind.fromLegacy ? kind.fromLegacy(raw) : raw
    // A bake writes its own files again, so what is in them stays as the bake wrote it.
    const written = isObject(file) && file.id === row.id && file.kind === row.kind && !row.path.startsWith('built/')
    const own = uidOf(row.kind, row.id, row.uid, written ? file.uid : undefined)
    const newest = written && forward(kind, file)
    if (newest) upgraded[row.path] = withUid(newest, own)
    return withUid(row, own)
  }
  const rows = content.map(contentRow)
  for (const path of Object.keys(files).toSorted()) {
    const file = files[path]
    if (!isNotes(path, file)) continue
    const newest = forward(messageNotes, file)
    if (newest) upgraded[path] = withUid(newest, uidOf(messageNotes.name, file.id, file.uid))
  }
  upgraded['automata.json'] = {
    ...withUid(manifest, uid),
    ...(Array.isArray(manifest.content) && { content: rows }),
    ...(Array.isArray(manifest.assets) && {
      assets: assets.map((row) => (isListed(row) ? withUid(row, uidOf(row.kind, row.id, row.uid)) : row)),
    }),
  }
  return Object.fromEntries(
    Object.entries(upgraded).filter(([path, file]) => JSON.stringify(file) !== JSON.stringify(files[path])),
  )
}
