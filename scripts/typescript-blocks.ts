export function typescriptBlocks(page: string) {
  return Array.from(page.matchAll(/^`{3}(?:ts|typescript)\b[^\n]*\n([\s\S]*?)^`{3}/gm), (match) => match[1]!)
}
