/** Keeps private values for the lifetime of their hosts, even when the hosts are frozen. */
export function attachment<Host extends object, Value>() {
  const values = new WeakMap<Host, Value>()
  return {
    get(host: Host): Value | undefined {
      // Splat levels and draw parts inherit attachments from their source geometry.
      for (let current: Host | null = host; current !== null; current = Object.getPrototypeOf(current)) {
        if (values.has(current)) return values.get(current)
      }
      return undefined
    },
    set(host: Host, value: Value) {
      values.set(host, value)
    },
    delete(host: Host) {
      values.delete(host)
    },
  }
}
