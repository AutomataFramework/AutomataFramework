function group(value: unknown): value is object {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// A scene can adjust one response field. Projections are complete, mutually exclusive lens choices.
export function overrideSettings(base: object | undefined, overrides: object): Record<string, unknown> {
  const fields: Record<string, unknown> = { ...base }
  for (const [name, value] of Object.entries(overrides)) {
    const current = fields[name]
    fields[name] = name !== 'projection' && group(current) && group(value) ? overrideSettings(current, value) : value
  }
  return fields
}
