import type { AssetServer, Handle } from './server.ts'

/**
 * Groups discovered while decoding a file share its lifetime, even if the last validation fails.
 * @param assets - Asset collection to load from.
 * @param name - Bundle identifier.
 * @param prepare - Prepares assets for use.
 */
export async function loadAssetBundle<Value extends object>(
  assets: AssetServer,
  name: string,
  prepare: (read: (ids: readonly string[]) => Promise<Record<string, unknown>>) => Promise<Value>,
) {
  const owned = new Map<string, Handle<unknown>>()
  let closed = false
  function release() {
    closed = true
    for (const handle of owned.values()) assets.release(handle)
    owned.clear()
  }
  async function read(ids: readonly string[]) {
    if (closed) throw Error('Released asset group: ' + name)
    const unique = [...new Set(ids)]
    const next = unique.filter((id) => !owned.has(id))
    if (next.length) {
      const handles = Object.fromEntries(next.map((id) => [id, assets.load(id)]))
      await assets.loadGroup(name, handles)
      for (const [id, handle] of Object.entries(handles)) {
        if (closed || owned.has(id)) assets.release(handle)
        else owned.set(id, handle)
      }
      if (closed) throw Error('Released asset group: ' + name)
    }
    return Object.fromEntries(unique.map((id) => [id, assets.get(owned.get(id)!)]))
  }
  try {
    return { ...(await prepare(read)), release }
  } catch (error) {
    release()
    throw error
  }
}
