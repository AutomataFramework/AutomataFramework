import { contentKey } from '../edits/key.ts'

/** Describes a project-relative file and its size in bytes. The change marker is specific to the adapter. */
export type FolderEntry = { readonly path: string; readonly bytes: number; readonly changed: number }
/** Accesses files relative to a project root using slash-separated paths. */
export type FolderFiles = {
  /** Lists files recursively. Pass an empty string for the project root. */
  list(folder: string): Promise<readonly FolderEntry[]>
  /** Reads the complete file. Rejects if the path is missing. */
  read(path: string): Promise<Uint8Array>
  /** Creates a file or replaces its entire contents. */
  writeWhole(path: string, bytes: Uint8Array): Promise<void>
  /** Deletes the file if it exists. */
  remove(path: string): Promise<void>
  /** Reports changed paths and returns a function that stops the subscription. */
  watch(listener: (paths: readonly string[]) => void): () => void
}

/**
 * Returns the path unchanged if it names a file or folder within the project.
 * @param path - Slash-separated path relative to the project root.
 * @throws If the path is absolute, contains traversal or uses an invalid segment.
 */
export function checkPath(path: string): string {
  if (!contentKey('root/' + path).ok || /[:\0]|[. ](\/|$)/.test(path)) throw Error('Invalid folder path')
  return path
}

/**
 * Creates an in-memory folder that copies bytes on read and write.
 * Each write or successful deletion increments `writes`. For recovery tests,
 * `stopAfter(count)` clears watchers and throws just after the next `count` changes take effect.
 * @param files - Initial bytes by path.
 */
export function memoryFolder(files: Readonly<Record<string, Uint8Array>> = {}): FolderFiles & {
  readonly writes: number
  stopAfter(count: number): void
} {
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
  }
}
