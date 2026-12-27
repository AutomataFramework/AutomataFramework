import type { HostPort } from './host.ts'

/**
 * Run on a fresh test host. No purchase, download or browser permission is required.
 * @param makeHost - Creates a host for each contract check.
 */
export async function hostSuite(makeHost: () => HostPort | Promise<HostPort>): Promise<void> {
  const host = await makeHost()
  const { storage, screen, lifecycle, can } = host
  const game = 'host-suite'
  const key = 'automata:host-suite:settings'
  const before = await storage.open(game)
  storage.write(key, 'first')
  storage.write(key, 'last')
  await storage.flush()
  if ((await storage.open(game)).get(key) !== 'last') throw Error('A flushed write was lost.')
  if ((await storage.open('other')).has(key)) throw Error('Storage leaked across games.')
  await storage.open(game)
  storage.write(key, null)
  await storage.flush()
  if ((await storage.open(game)).has(key)) throw Error('A deleted key returned.')
  storage.write(key, before.get(key) ?? null)
  await storage.flush()
  for (const inset of Object.values(screen.safeArea))
    if (!Number.isFinite(inset) || inset < 0) throw Error('Invalid screen inset.')
  let detached = false
  function changed() {
    if (detached) throw Error('A removed listener was called.')
  }
  for (const stop of [screen.onChange(changed), lifecycle.onPause(changed), lifecycle.onResume(changed)]) {
    stop()
    stop()
  }
  detached = true
  if (!can.fullscreen && (await screen.setFull(true))) throw Error('Fullscreen unavailable.')
  if (can.purchases && !host.store) throw Error('Missing store.')
  if (host.store && !(await host.store.owned()).every((item) => typeof item === 'string'))
    throw Error('Invalid ownership.')
  if (can.saveFiles === 'none') {
    const result = await host.deliver(new Blob(), 'empty.txt')
    if (result.how !== 'refused' || !result.reason) throw Error('Missing file refusal.')
  }
  await host.ready()
}
