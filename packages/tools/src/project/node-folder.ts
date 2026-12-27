import type { ProjectKinds, SyncPort } from '@automataframework/core'
import { gate } from '../export/check.ts'
import { readProject } from '../export/read-project.ts'
import { nodeFolder } from '../lib/node-folder.ts'
export { nodeFolder }
import { folderSync } from '../sync/index.ts'

/**
 * Open the game's local edit log for a development server.
 * @param root - Project root.
 * @param kinds - Project content definitions.
 */
export async function liveContent(root = process.cwd(), kinds?: ProjectKinds): Promise<SyncPort> {
  return folderSync(nodeFolder(root), kinds ?? readProject(root, (await gate(root)).kinds).kinds)
}
