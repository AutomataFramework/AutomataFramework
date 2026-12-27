import { bakeWalk, output } from './walk.ts'

async function importWalk(url: string) {
  const model = new Uint8Array(await (await fetch(url)).arrayBuffer())
  return Array.from(await (await bakeWalk(model)).read(output))
}
export type WalkPage = { importWalk: typeof importWalk }
Object.assign(window, { importWalk })
