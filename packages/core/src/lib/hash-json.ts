const offset = 0xcbf29ce484222325n
const prime = 0x100000001b3n
const mask = 0xffffffffffffffffn

const sorted = (_key: string, value: unknown): unknown => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}

/** The 64-bit FNV-1a hash of a text's UTF-8 bytes. */
export function hashText(text: string): bigint {
  let hash = offset
  for (const byte of new TextEncoder().encode(text)) hash = ((hash ^ BigInt(byte)) * prime) & mask
  return hash
}

export function sortedJson(value: unknown): string {
  return JSON.stringify(value, sorted) ?? 'undefined'
}

export function hashJson(value: unknown): string {
  return hashText(sortedJson(value)).toString(16).padStart(16, '0')
}
