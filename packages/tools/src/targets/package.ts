import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, cpSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clipCredits, notices } from '../credits/credits.ts'
import type { FolderFiles, Manifest, Sha256 } from '@automataframework/core'
import type { ExportBuild, ToolContext } from '../lib/tool-module.ts'
import { nodeFolder } from '../project/node-folder.ts'
import { packZip } from '../sync/zip.ts'

export async function writeNotices(site: FolderFiles, manifest: Manifest) {
  const credits = await clipCredits(site, manifest)
  if (credits.length) await site.writeWhole('THIRD_PARTY_NOTICES.txt', new TextEncoder().encode(notices(credits)))
  return [...new Set(credits.map(({ line }) => line).filter((line) => line.trim()))]
}

export function fileInfo(path: string, bytes: Uint8Array) {
  return { path, bytes: bytes.length, sha256: hash('sha256', bytes) as Sha256 }
}

function empty(folder: string) {
  if (!existsSync(folder)) return true
  if (lstatSync(folder).isSymbolicLink()) throw Error('Choose a destination without a symbolic link.')
  return readdirSync(folder).length === 0
}
export async function directory(build: ExportBuild, _settings: unknown, { folder }: ToolContext) {
  if (empty(folder)) cpSync(build.folder, folder, { recursive: true, force: false, errorOnExist: true })
  else {
    const current = nodeFolder(folder)
    const paths = (await current.list('')).map((file) => file.path).toSorted()
    const expected = build.files.map((file) => file.path).toSorted()
    if (paths.length !== expected.length || paths.some((path, index) => path !== expected[index]))
      throw Error('Choose an empty output folder.')
    for (const file of build.files) {
      // oxlint-disable-next-line no-await-in-loop -- compare one file at a time before reusing an export
      if (fileInfo(file.path, await current.read(file.path)).sha256 !== file.sha256)
        throw Error('Choose an empty output folder.')
    }
  }
  return {
    path: folder,
    bytes: build.files.reduce((sum, file) => sum + file.bytes, 0),
    sha256: hash('sha256', JSON.stringify(build.files)) as Sha256,
  }
}

export async function archive(build: ExportBuild, _settings: unknown, { folder }: ToolContext) {
  const bytes = await packZip(nodeFolder(build.folder), '')
  const path = join(folder, 'game.zip')
  if (empty(folder)) {
    mkdirSync(folder, { recursive: true })
    writeFileSync(path, bytes, { flag: 'wx' })
  } else if (
    readdirSync(folder).length !== 1 ||
    !existsSync(path) ||
    !lstatSync(path).isFile() ||
    !readFileSync(path).equals(bytes)
  )
    throw Error('Choose an empty output folder.')
  return fileInfo(path, bytes)
}
