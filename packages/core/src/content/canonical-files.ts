import { type ZodType, z } from 'zod'
import { schemaFromJson } from '../content-set/registry.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { parseJson } from '../kinds/locate.ts'
import { manifestKind } from '../kinds/manifest.ts'
import { isNotes, messageNotes } from '../words/message-notes.ts'
import { isObject } from '../lib/json.ts'
import { writeContent } from './canonical.ts'
import { isListed, rowsOf, upgradeFiles } from './upgrade-files.ts'

/** One of the game's own kinds, from its JSON Schema file. A file of a kind that cannot be read is left alone. */
function ownSchema(file: unknown): ZodType {
  try {
    return isObject(file) ? schemaFromJson(file) : z.never()
  } catch {
    return z.never()
  }
}

/** `look3D` may also be an object with the settings of a preset. The package that draws the look checks those. */
export function namedLook(manifest: unknown): unknown {
  if (!isObject(manifest) || !isObject(manifest.look3D)) return manifest
  return { ...manifest, look3D: manifest.look3D.preset }
}

/**
 * The text that each file of a game should have: its newest format, with a `uid`, in the one form of `writeContent`.
 * `texts` holds each file's text by its path, the game's own kinds and the notes for translators included. The result
 * holds only the files whose text changes. A file with a mistake or of a kind that is not known is not in it, and
 * neither is one that a bake wrote.
 * @param texts - Source texts by file.
 * @param kinds - Content kinds registered by the game.
 */
export function canonicalFiles(
  texts: Readonly<Record<string, string>>,
  kinds: Readonly<Record<string, ContentKind | ZodType>>,
): Record<string, string> {
  const files = Object.fromEntries(
    Object.entries(texts).flatMap(([path, text]) => {
      const parsed = parseJson(text)
      return parsed.ok ? [[path, parsed.value]] : []
    }),
  )
  const newest = { ...files, ...upgradeFiles(files, kinds) }
  const manifest = newest['automata.json']
  const changed: Record<string, string> = {}
  function save(path: string, schema: ZodType, checked: unknown = newest[path]): void {
    if (!schema.safeParse(checked).success) return
    const text = writeContent({ schema }, newest[path])
    if (text !== texts[path]) changed[path] = text
  }
  save('automata.json', manifestKind.schema, namedLook(manifest))
  if (!isObject(manifest)) return changed
  for (const path of Object.keys(files)) if (isNotes(path, newest[path])) save(path, messageNotes.schema)
  const own = isObject(manifest.kinds) ? manifest.kinds : {}
  for (const row of rowsOf(manifest.content)) {
    if (!isListed(row) || row.path.startsWith('built/')) continue
    const file = newest[row.path]
    if (!isObject(file) || file.id !== row.id || file.kind !== row.kind) continue
    const known = Object.hasOwn(kinds, row.kind) ? kinds[row.kind] : undefined
    if (known) save(row.path, 'schema' in known ? known.schema : known)
    else if (Object.hasOwn(own, row.kind)) {
      // The game's own schema leaves out the lines that every file starts with.
      const { format: _format, id: _id, uid: _uid, kind: _kind, ...rest } = file
      save(row.path, ownSchema(files[String(own[row.kind])]), rest)
    }
  }
  return changed
}
