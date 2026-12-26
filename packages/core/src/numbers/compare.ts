export function compareNames(first: string, second: string) {
  return first < second ? -1 : first > second ? 1 : 0
}

export function compare(
  found: number | boolean,
  { is, value }: { is: '==' | '!=' | '>' | '<' | '>=' | '<='; value: number | boolean },
) {
  if (is === '==') return found === value
  if (is === '!=') return found !== value
  if (typeof found !== 'number' || typeof value !== 'number') return false
  switch (is) {
    case '>=':
      return found >= value
    case '>':
      return found > value
    case '<=':
      return found <= value
    case '<':
      return found < value
  }
}
