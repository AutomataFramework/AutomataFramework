/**
 * The lines, counted from 1, where a clamp starts in `text`: a `Math.min` whose own brackets hold a `Math.max`, or the
 * other way round, however many lines the formatter wraps it over.
 */
export function clampLines(text: string): number[] {
  const starts = new Set<number>()
  for (const call of text.matchAll(/Math\.(min|max)\s*\(/g)) {
    const other = call[1] === 'min' ? /Math\.max\s*\(/ : /Math\.min\s*\(/
    let depth = 0
    let end = call.index + call[0].length - 1
    for (; end < text.length; end += 1) {
      if (text[end] === '(') depth += 1
      else if (text[end] === ')' && (depth -= 1) === 0) break
    }
    if (other.test(text.slice(call.index, end))) starts.add(text.slice(0, call.index).split('\n').length)
  }
  return [...starts]
}
