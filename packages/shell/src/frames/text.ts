import type { Item } from '../formats/screen-schemas.ts'

/** Translate first, preserving where the language puts each state value. Never interpret a value as markup. */
export function textParts(
  item: Extract<Item, { type: 'text' }>,
  word: (name: string, gaps?: Record<string, string>) => string,
  read: (path: string) => string,
) {
  const values = Object.entries(item.shows ?? {})
  const fills = Object.entries(item.fills ?? {}).map(([gap, name]) => [gap, word(name)])
  const markers = values.map(([gap], index) => [gap, `\uE000${index}\uE000`])
  const words = word(item.words, Object.fromEntries([...fills, ...markers]))
  return words
    .split(/\uE000(\d+)\uE000/)
    .map((part, index) => (index % 2 ? read(values[Number(part)]?.[1] ?? '') : part))
}
