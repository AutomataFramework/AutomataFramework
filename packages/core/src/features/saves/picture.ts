/** The longest picture a save keeps, in characters: a 160 by 90 JPEG is well under it. */
const longest = 24_000
// Only a JPEG or WebP data URL, and only base64 letters after the comma: never an address, never markup.
const shape = /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/

/**
 * A save's picture when it is safe to keep and draw, else undefined. Core checks it here on every write and every
 * read, so a file brought in can never make the page ask an address for anything.
 */
export function keptPicture(value: unknown): string | undefined {
  return typeof value === 'string' && value.length <= longest && shape.test(value) ? value : undefined
}

/** A save's play time in ticks when it is a whole number, 0 or more, else undefined. */
export function keptPlayed(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}
