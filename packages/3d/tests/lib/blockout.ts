// The blockout fixture in Node: its files read from the folder, and physics loaded, before a test plays it.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { loadGame } from '@automataframework/core'
import { loadPhysics } from '@automataframework/physics'

const folder = fileURLToPath(new URL('../fixtures/blockout/public/', import.meta.url))

export async function loadBlockout(): Promise<void> {
  await loadPhysics()
  const loaded = await loadGame((path) => readFile(folder + path, 'utf8'))
  if (!loaded.ok) throw new Error(loaded.problems.map((p) => `${p.file}:${p.line} ${p.message}`).join('\n'))
}

type Push = [number, number]
/** One tick of input for player 1: the sticks pushed, and the buttons held. */
export const input = (sticks: { move?: Push; camera?: Push; zoom?: Push } = {}, down: string[] = []) => [
  { down, sticks: { move: sticks.move ?? [0, 0], camera: sticks.camera ?? [0, 0], zoom: sticks.zoom ?? [0, 0] } },
]
