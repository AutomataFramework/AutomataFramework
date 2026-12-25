/** A private, non-enumerable slot on a render object. Its lifetime is the object's own. */
export function attachment<Host extends object, Value>() {
  const key = Symbol()
  type WithValue = Host & { [key]?: Value }
  return {
    get: (host: Host) => (host as WithValue)[key],
    set(host: Host, value: Value) {
      Object.defineProperty(host, key, { configurable: true, value })
    },
    delete(host: Host) {
      delete (host as WithValue)[key]
    },
  }
}
