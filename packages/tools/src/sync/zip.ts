import { zipSync } from 'fflate'
import { checkPath, type FolderFiles } from './files.ts'

/**
 * Packs project files into a ZIP archive.
 * @param files - Folder adapter supplying file bytes.
 * @param folder - Folder path to pack.
 */
export async function packZip(files: FolderFiles, folder: string): Promise<Uint8Array> {
  const prefix = folder ? checkPath(folder) + '/' : ''
  const entries: Record<string, Uint8Array> = Object.create(null)
  for (const path of (await files.list(folder)).map((entry) => entry.path).toSorted()) {
    if (!path.startsWith(prefix)) throw Error('File outside the build: ' + path)
    const name = checkPath(path.slice(prefix.length))
    // oxlint-disable-next-line no-await-in-loop -- bound reads on tablets
    entries[name] = await files.read(path)
  }
  // ZIP dates are local wall times. A fixed UTC instant would change bytes across time zones.
  return zipSync(entries, { level: 6, mtime: new Date(2000, 0, 1) })
}
