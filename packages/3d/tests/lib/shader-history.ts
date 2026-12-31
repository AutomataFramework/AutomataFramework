// The historical digests include the entire ordered key. Undo only U1d's key changes before hashing.
export function historicalKey(line: string) {
  if (!line.includes(' | forward ')) return line
  if (line.includes(' | RETRO | '))
    return line.replace(' | forward ', ' | vintage ').replace(' | RETRO | ', ' | ').replace(' | lights=4 | ', ' | ')
  return line.replace(' | forward ', ' | modern ').replace(' | PHYSICAL | ', ' | ')
}
