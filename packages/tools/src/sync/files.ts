import { contentKey } from '@automataframework/core'

/** Identifies a folder entry by path, byte count and change time. */
export type FolderEntry = { readonly path: string; readonly bytes: number; readonly changed: number }
/** Provides file operations for a project folder. */
export type FolderFiles = {
  /** All files below this folder, with paths relative to the project. */
  list(folder: string): Promise<readonly FolderEntry[]>
  read(path: string): Promise<Uint8Array>
  writeWhole(path: string, bytes: Uint8Array): Promise<void>
  remove(path: string): Promise<void>
  watch(listener: (paths: readonly string[]) => void): () => void
}

export function checkPath(path: string): string {
  if (!contentKey('root/' + path).ok || /[:\0]|[. ](\/|$)/.test(path)) throw Error('Invalid folder path')
  return path
}

/**
 * Creates an in-memory folder with optional initial files.
 * @param files - Initial bytes by path.
 */
export function memoryFolder(files: Readonly<Record<string, Uint8Array>> = {}) {
  const contents = new Map<string, { bytes: Uint8Array; changed: number }>()
  const listeners = new Set<(paths: readonly string[]) => void>()
  let writes = 0
  let stop = Infinity
  for (const [path, bytes] of Object.entries(files))
    contents.set(checkPath(path), { bytes: new Uint8Array(bytes), changed: 0 })
  function changed(path: string) {
    if (++writes === stop) {
      listeners.clear()
      throw Error('Folder stopped after write ' + writes)
    }
    for (const listener of listeners) listener([path])
  }
  return {
    stopAfter(count: number) {
      stop = writes + count
    },
    get writes() {
      return writes
    },
    async list(folder: string) {
      const prefix = folder ? checkPath(folder) + '/' : ''
      return [...contents]
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, file]) => ({ path, changed: file.changed, bytes: file.bytes.length }))
    },
    async read(path: string) {
      const file = contents.get(checkPath(path))
      if (!file) throw Error('Missing file ' + path)
      return new Uint8Array(file.bytes)
    },
    async writeWhole(path: string, bytes: Uint8Array) {
      contents.set(checkPath(path), { bytes: new Uint8Array(bytes), changed: writes + 1 })
      changed(path)
    },
    async remove(path: string) {
      if (contents.delete(checkPath(path))) changed(path)
    },
    watch(listener: (paths: readonly string[]) => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  } satisfies FolderFiles & { stopAfter(count: number): void; readonly writes: number }
}
