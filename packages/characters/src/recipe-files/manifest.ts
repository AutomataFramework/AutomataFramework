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
export async function retryBusy<Value>(operation: () => Promise<Value>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation()
    } catch (error) {
      const code = (error as { code?: string })?.code
      if (attempt >= 6 || (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY')) throw error
      await pause(10 * attempt)
    }
  }
}

const claimLifetime = 30000
export class ManifestLockTimeout extends Error {
  constructor() {
    super('Timed out waiting to update automata.json. Check for stalled writers in ' + locks + '.')
  }
}

async function expireClaim(project: FolderFiles, path: string) {
  let at: unknown
  try {
    at = JSON.parse(await retryBusy(() => readText(project, path)))?.at
  } catch {
    // A writer may already have withdrawn. Never infer age from a missing or unreadable timestamp.
    return
  }
  if (typeof at === 'number' && Number.isFinite(at) && Date.now() - at > claimLifetime)
    await retryBusy(() => project.remove(path))
}

// FolderFiles has no exclusive create. Publish a unique claim and enter only when it is the sole claim.
// On a tie the lowest name stays put while the others withdraw and wait for an empty directory.
async function acquire(project: FolderFiles, claim: string) {
  let at = 0
  const publish = () => {
    at = Date.now()
    const payload = encode.encode(JSON.stringify({ at }))
    return retryBusy(() => project.writeWhole(claim, payload))
  }
  await publish()
  for (let attempt = 0; attempt < 250; attempt++) {
    const entries = await retryBusy(() => project.list(locks))
    const claims = entries.map(({ path }) => path).filter((path) => path.endsWith('.lock'))
    if (claims.length === 1 && claims[0] === claim) return at + claimLifetime
    if (claims.includes(claim) && claims.some((path) => path < claim)) {
      await retryBusy(() => project.remove(claim))
    } else if (!claims.length) {
      await publish()
      continue
    } else {
      await Promise.all(claims.filter((path) => path !== claim).map((path) => expireClaim(project, path)))
    }
    await pause(20)
  }
  throw new ManifestLockTimeout()
}
// oxlint-enable no-await-in-loop

const compare = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0)

function orderAuthored<Row extends { id: string; kind: string; path: string }>(
  rows: Row[],
  kind: string,
  suffix: string,
  extension: string,
) {
  const authored = (row: Row) =>
    row.kind === kind && row.id.endsWith(suffix) && row.path === 'built/' + row.id.slice(0, -suffix.length) + extension
  const ordered = rows.filter(authored).toSorted((left, right) => compare(left.id, right.id))
  let index = 0
  for (const [slot, row] of rows.entries()) {
    if (authored(row)) rows[slot] = ordered[index++]!
  }
}

function manifestText(manifest: Manifest, authoredFiles: ReadonlySet<string>) {
  const text = JSON.stringify(manifest, null, 2) + '\n'
  const formatted = canonicalFiles({ [file]: text }, {})[file]
  if (!formatted) return text

  // Standard formatting can upgrade older manifests, omit defaults or assign unrelated files new UIDs.
  const untouched = (row: { path: string }) => !authoredFiles.has(row.path)
  function unrelated({ content, assets, ...settings }: Manifest) {
    const data = { ...settings, content: content.filter(untouched), assets: assets.filter(untouched) }
    return JSON.stringify(data, (_key, value: unknown) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value
      return Object.fromEntries(Object.entries(value).toSorted(([left], [right]) => compare(left, right)))
    })
  }
  return unrelated(manifest) === unrelated(JSON.parse(formatted)) ? formatted : text
}

export async function saveFigures(project: FolderFiles, names: readonly string[], inputs?: ReadonlySet<string>) {
  const claim = locks + '/' + crypto.randomUUID() + '.lock'
  let failed = false
  try {
    const expires = await acquire(project, claim)
    const manifest = JSON.parse(await retryBusy(() => readText(project, file))) as Manifest
    const authoredFiles = new Set(inputs)
    let changed = false
    for (const name of names) {
      const registration = registerFigure(manifest, name)
      if (registration.changed) changed = true
      authoredFiles.add(registration.figure.path)
      authoredFiles.add(registration.asset.path)
    }
    if (!changed) return
    orderAuthored(manifest.content, 'figure3D', '-figure', '.json')
    orderAuthored(manifest.assets, 'model3D', '-body', '.glb')
    const bytes = encode.encode(manifestText(manifest, authoredFiles))
    await retryBusy(() => {
      if (Date.now() > expires) throw new ManifestLockTimeout()
      return project.writeWhole(file, bytes)
    })
  } catch (error) {
    failed = true
    throw error
  } finally {
    await retryBusy(() => project.remove(claim)).catch((error: unknown) => {
      if (!failed) throw error
    })
  }
}
