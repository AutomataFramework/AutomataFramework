import { z } from 'zod'
import { readContent, type ContentKind, type FolderFiles } from '@automataframework/core'

/** The files in a game's public folder and the files supplied with the base figures. */
export type FigureFiles = { readonly project: FolderFiles; readonly supplied: FolderFiles }

export const listing = z.object({ content: z.array(z.object({ kind: z.string(), id: z.string(), path: z.string() })) })

export async function readText(files: FolderFiles, path: string) {
  return new TextDecoder().decode(await files.read(path))
}

export async function readJson(files: FolderFiles, path: string) {
  if (!path.endsWith('.json')) throw Error()
  return JSON.parse(await readText(files, path)) as unknown
}

export async function listed<Value extends { id: string }>(
  files: FolderFiles,
  kind: ContentKind<Value>,
  id: string,
): Promise<Value> {
  const { content } = listing.parse(await readJson(files, 'automata.json'))
  const entry = content.find((row) => row.kind === kind.name && row.id === id)
  if (!entry) throw Error()
  const result = readContent(kind, await readJson(files, entry.path), { file: entry.path })
  if (!result.ok || result.value.id !== id) throw Error()
  return result.value
}

export async function suppliedModel(supplied: FolderFiles, path: string, prepared?: Uint8Array) {
  const bytes = prepared ?? (await supplied.read(path))
  return { bytes, source: await readText(supplied, 'SOURCE.md') }
}
