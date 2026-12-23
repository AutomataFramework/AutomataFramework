export type Lifetime3D = Set<() => void>
// Packed adapter vertices, textures and poses follow the source that owns their buffers.
const owners = Symbol('owners')
export function own3D<Value extends object>(owner: Lifetime3D | undefined, value: Value) {
  if (owner) Object.defineProperty(value, owners, { value: owner, configurable: true })
  return value
}
export const lifetime3D = (value: object) => (value as { [owners]?: Lifetime3D })[owners]
export function derived3D<Value extends object>(source: object, value: Value) {
  return own3D((source as { [owners]?: Lifetime3D })[owners], value)
}
export function dispose3D(owner: Lifetime3D) {
  for (const release of [...owner].toReversed()) release()
  owner.clear()
}
export function replaceable3D<Value extends object>(owner: Lifetime3D, create: () => Value) {
  const variants: Lifetime3D = new Set()
  owner.add(() => dispose3D(variants))
  return () => {
    dispose3D(variants)
    return own3D(variants, create())
  }
}
export function keeper3D(account: (bytes: number) => void) {
  const releases = new Set<() => void>()
  return {
    keep<Value>(value: Value, bytes: number, release: (value: Value) => void, source?: object) {
      if (bytes) account(bytes)
      const owner = source && lifetime3D(source)
      function free() {
        releases.delete(free)
        owner?.delete(free)
        release(value)
        if (bytes) account(-bytes)
      }
      releases.add(free)
      owner?.add(free)
      return value
    },
    close() {
      dispose3D(releases)
    },
  }
}
