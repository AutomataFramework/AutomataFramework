import type { Problem } from '@automataframework/core'
import { type CodeFile, gameFile } from './code.ts'

const rules = /^src\/(?:rules?|simulation|systems?)(?:\/.*)?\.[mc]?[jt]sx?$/
const trivia = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g
const calls =
  /(?<![\w$.])(?:Math\s*\.\s*(sin|cos|tan|atan2|hypot|exp|log|cbrt|random)\s*\(|Date\s*\.\s*(now)\s*\(|new\s+Date\s*\(\s*\))/g

const blank = (text: string) => text.replace(/[^\n]/g, ' ')

// The game entry can register drawing callbacks alongside its simulation systems.
function simulationSource(source: string) {
  const code = source.replace(trivia, (text) => (text.startsWith('/') ? blank(text) : '0' + blank(text.slice(1))))
  const rendering =
    /\b(?:onDraw|onPrepare)\s*:\s*\[|\b(?:draw|render)\s*\([^()]*\)\s*\{|\([^()]*:\s*(?:Renderer|SimulationView)\b[^()]*\)\s*(?:=>\s*)?\{/g
  let match
  let result = ''
  let start = 0
  while ((match = rendering.exec(code))) {
    const open = match[0].at(-1)
    const close = open === '[' ? ']' : '}'
    let depth = 1
    let end = rendering.lastIndex
    while (depth && end < code.length) {
      if (code[end] === open) depth++
      if (code[end] === close) depth--
      end++
    }
    result += code.slice(start, match.index) + blank(code.slice(match.index, end))
    start = rendering.lastIndex = end
  }
  return result + code.slice(start)
}

export function determinismProblems(files: readonly CodeFile[]): Problem[] {
  const problems: Problem[] = []
  for (const { file, lines } of files) {
    if (file !== gameFile && !rules.test(file)) continue
    const source = simulationSource(lines.join('\n'))
    if (file === gameFile && !/\bexport\s+(?:const|let|var)\s+game\b/.test(source)) continue
    for (const match of source.matchAll(calls)) {
      const method = match[1]
      const name = method ? 'Math.' + method : match[2] ? 'Date.now' : 'new Date()'
      problems.push({
        file,
        line: source.slice(0, match.index).split('\n').length,
        message: name + ' can make a replay diverge across runs or engines.',
        fix: !method
          ? 'Use gameTick(simulation) from @automataframework/core for elapsed time.'
          : method === 'random'
            ? 'Use random(simulation) from @automataframework/core.'
            : 'Use deterministic helpers such as sine, cosine or angleOf from @automataframework/core, or a lookup table.',
      })
    }
  }
  return problems
}
