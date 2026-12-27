import { randomUUID } from 'node:crypto'
import { watch } from 'node:fs'
import { lstat, mkdir, open, readFile, readdir, rename, rm, rmdir } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import type { ProjectKinds, SyncPort } from '@automataframework/core'
import { gate } from '../export/check.ts'
import { readProject } from '../export/read-project.ts'
import { checkPath, type FolderEntry, type FolderFiles } from '../sync/files.ts'
import { folderSync } from '../sync/index.ts'

function missing(error: unknown) {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}

/**
 * Creates a filesystem adapter rooted at a local directory.
 * @param path - Folder root.
 */
export function nodeFolder(path: string): FolderFiles {
  const root = resolve(path)
  // oxlint-disable no-await-in-loop -- check each parent before descending and prune empty folders from the bottom up
  async function place(key: string) {
    let file = root
    for (const part of checkPath(key).split('/')) {
      file = join(file, part)
      try {
        if ((await lstat(file)).isSymbolicLink()) throw Error('Folder paths cannot cross symbolic links')
      } catch (error) {
        if (!missing(error)) throw error
      }
    }
    return file
  }
  async function list(folder: string) {
    const entries: FolderEntry[] = []
    async function visit(directory: string, prefix: string) {
      const children = await readdir(directory, { withFileTypes: true }).catch((error) => {
        if (missing(error)) return []
        throw error
      })
      for (const child of children) {
        const key = prefix + child.name
        const file = join(directory, child.name)
        if (child.isDirectory()) {
          if (!['.git', 'node_modules'].includes(child.name)) await visit(file, key + '/')
        } else if (child.isFile() && !child.name.endsWith('.automata-tmp')) {
          const info = await lstat(file).catch((error) => {
            if (!missing(error)) throw error
          })
          if (info?.isFile()) entries.push({ path: key, bytes: info.size, changed: info.mtimeMs })
        }
      }
    }
    await visit(folder ? await place(folder) : root, folder ? folder + '/' : '')
    return entries
  }
  return {
    list,
    async read(key) {
      return new Uint8Array(await readFile(await place(key)))
    },
    async writeWhole(key, bytes) {
      const file = await place(key)
      await mkdir(dirname(file), { recursive: true })
      const temporary = join(dirname(file), randomUUID() + '.automata-tmp')
      const handle = await open(temporary, 'wx')
      try {
        try {
          await handle.writeFile(bytes)
          await handle.sync()
        } finally {
          await handle.close()
        }
        await rename(temporary, file)
      } finally {
        await rm(temporary, { force: true })
      }
    },
    async remove(key) {
      const file = await place(key)
      await rm(file, { force: true })
      if (!key.startsWith('.automata/journal/')) return
      for (let parent = dirname(file); parent !== join(root, '.automata', 'journal'); parent = dirname(parent)) {
        try {
          await rmdir(parent)
        } catch (error) {
          if (missing(error) || (error as NodeJS.ErrnoException).code === 'ENOTEMPTY') break
          throw error
        }
      }
    },
    watch(listener) {
      const watcher = watch(root, { recursive: true, persistent: false }, (_event, name) => {
        if (name) listener([name.split(sep).join('/')])
      })
      watcher.on('error', () => {})
      return () => watcher.close()
    },
  }
}

/**
 * Open the game's local edit log for a development server.
 * @param root - Project root.
 * @param kinds - Project content definitions.
 */
export async function liveContent(root = process.cwd(), kinds?: ProjectKinds): Promise<SyncPort> {
  return folderSync(nodeFolder(root), kinds ?? readProject(root, (await gate(root)).kinds).kinds)
}
