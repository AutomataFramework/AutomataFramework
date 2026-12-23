export function plainData(root: unknown, name: string) {
  const seen = new Map<object, string>()
  const findings: string[] = []
  function visit(value: unknown, path: string) {
    if (value == null || typeof value === 'string' || typeof value === 'boolean') return
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) findings.push(path + ' is ' + value + '. Store a finite number.')
      return
    }
    if (typeof value !== 'object') {
      findings.push(path + ' is a ' + typeof value + '. Store plain data.')
      return
    }
    const first = seen.get(value)
    if (first !== undefined) {
      findings.push(path + ' is the same object as ' + first + '. Store its name or its entity.')
      return
    }
    seen.set(value, path)
    const prototype = Object.getPrototypeOf(value)
    if (prototype !== null && prototype !== Object.prototype && prototype !== Array.prototype) {
      findings.push(path + ' is a ' + prototype.constructor.name + '. Store a plain record or an array.')
      return
    }
    for (const [key, child] of Object.entries(value))
      visit(child, Array.isArray(value) ? path + '[' + key + ']' : path + '.' + key)
  }
  visit(root, name)
  return findings
}
