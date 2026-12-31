import { canonicalFiles, type FolderFiles, type Manifest } from '@automataframework/core'
import { readText } from './files.ts'

const file = 'automata.json'
const locks = '.automata/figure-author'
const encode = new TextEncoder()
const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

export function registerFigure(manifest: Manifest, name: string) {
  const figure = { kind: 'figure3D', id: name + '-figure', path: 'built/' + name + '.json' }
  const asset = { kind: 'model3D', id: name + '-body', path: 'built/' + name + '.glb', role: 'figure' } as const
  let changed = false
  function register<Row extends { id: string; path: string; kind: string }>(list: Row[], item: Row) {
    const prior = list.find((row) => row.id === item.id || row.path === item.path)
    if (prior && (prior.id !== item.id || prior.path !== item.path || prior.kind !== item.kind)) throw Error()
    if (!prior) {
      list.push(item)
      changed = true
    }
  }
  register(manifest.content, figure)
  register((manifest.assets ??= []), asset)
  return { figure, asset, changed }
}

// oxlint-disable no-await-in-loop -- each retry depends on the previous filesystem operation
async function retryBusy(operation: () => Promise<void>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation()
    } catch (error) {
      const code = (error as { code?: string })?.code
      if (attempt >= 6 || (code !== 'EPERM' && code !== 'EBUSY')) throw error
      await pause(10 * attempt)
    }
  }
}

// FolderFiles has no exclusive create. Publish a unique claim and enter only when it is the sole claim.
// On a tie the lowest name stays put while the others withdraw and wait for an empty directory.
async function acquire(project: FolderFiles, claim: string) {
  const publish = () => retryBusy(() => project.writeWhole(claim, new Uint8Array()))
  await publish()
  for (let attempt = 0; attempt < 250; attempt++) {
    const claims = (await project.list(locks)).map(({ path }) => path)
    if (claims.length === 1 && claims[0] === claim) return
    if (claims.includes(claim) && claims.some((path) => path < claim)) {
      await retryBusy(() => project.remove(claim))
    } else if (!claims.length) {
      await publish()
      continue
    }
    await pause(20)
  }
  throw Error('Timed out waiting to update automata.json.')
}
// oxlint-enable no-await-in-loop

export async function saveFigures(project: FolderFiles, names: readonly string[]) {
  const claim = locks + '/' + crypto.randomUUID() + '.lock'
  try {
    await acquire(project, claim)
    const manifest = JSON.parse(await readText(project, file)) as Manifest
    let changed = false
    for (const name of names) {
      if (registerFigure(manifest, name).changed) changed = true
    }
    if (!changed) return
    const text = JSON.stringify(manifest, null, 2) + '\n'
    const bytes = encode.encode(canonicalFiles({ [file]: text }, {})[file] ?? text)
    await retryBusy(() => project.writeWhole(file, bytes))
  } finally {
    await retryBusy(() => project.remove(claim))
  }
}
