/** Collects release callbacks for resources that expire together. */
export type Lifetime = Set<() => void>
// Packed adapter vertices, textures and poses follow the source that owns their buffers.
const owners = Symbol('owners')
/**
 * Associates an object with a resource lifetime.
 * @param owner - Cleanup set to inherit, if any.
 * @param value - Object to mark.
 */
export function own<Value extends object>(owner: Lifetime | undefined, value: Value) {
  if (owner) Object.defineProperty(value, owners, { value: owner, configurable: true })
  return value
}
const lifetime3D = (value: object) => (value as { [owners]?: Lifetime })[owners]
/**
 * Gives a derived object its source's lifetime.
 * @param source - Object supplying the lifetime.
 * @param value - Object to associate.
 */
export function derived<Value extends object>(source: object, value: Value) {
  return own((source as { [owners]?: Lifetime })[owners], value)
}
/**
 * Releases owned resources in reverse order and clears the lifetime.
 * @param owner - Cleanup set to drain.
 */
export function dispose(owner: Lifetime) {
  for (const release of [...owner].toReversed()) release()
  owner.clear()
}
export function replaceable3D<Value extends object>(owner: Lifetime, create: () => Value) {
  const variants: Lifetime = new Set()
  owner.add(() => dispose(variants))
  return () => {
    dispose(variants)
    return own(variants, create())
  }
}
export function keeper3D(account: (bytes: number) => void) {
  const releases = new Set<() => void>()
  function track(release: () => void, source?: object) {
    const owner = source && lifetime3D(source)
    function free() {
      if (!releases.delete(free)) return
      owner?.delete(free)
      release()
    }
    releases.add(free)
    owner?.add(free)
    return free
  }
  return {
    track,
    keep<Value>(value: Value, bytes: number, release: (value: Value) => void, source?: object) {
      if (bytes) account(bytes)
      track(() => {
        release(value)
        if (bytes) account(-bytes)
      }, source)
      return value
    },
    close() {
      dispose(releases)
    },
  }
}
