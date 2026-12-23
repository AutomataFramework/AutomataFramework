import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import type { Plugin } from 'rolldown'
import { parseSync, Visitor } from 'rolldown/utils'

// A diagnostic build carries source positions through nested interpolation, concatenation,
// replacement and slicing. Only the original, unmarked build goes to the compilers.
export function shaderSources(plant?: { file: string; token: string }) {
  const locations: string[] = []
  function plugin(trace: boolean): Plugin {
    return {
      name: 'shader-sources',
      load(id) {
        const file = relative('.', id).replaceAll('\\', '/')
        if (!/^packages\/(modern-|vintage-)?3d\/src\/.*\.ts$/.test(file)) return
        if (!trace && file !== plant?.file) return
        let source = readFileSync(id, 'utf8')
        if (plant && file === plant.file) source = source.replace(plant.token, plant.token + 'missingShaderValue + ')
        if (!trace) return source

        const marks = new Map<number, number>()
        function mark(start: number, end: number) {
          let line = source.slice(0, start).split('\n').length
          for (const part of source.slice(start, end).split('\n')) {
            // Keep the text on either side of an interpolation contiguous for string checks like
            // screenPasses3D's search for an existing film uniform.
            if (source[start - 1] !== '}' && (part.trim() || source.startsWith('${', start + part.length)))
              marks.set(start, locations.push(file + ':' + line) - 1)
            line++
            start += part.length + 1
          }
        }
        new Visitor({
          TemplateElement(node) {
            mark(node.start + 1, node.end - (node.tail ? 1 : 2))
          },
          Literal(node) {
            if (typeof node.value === 'string' && /;|@location|@binding|void main\(\)\{\}/.test(node.value))
              mark(node.start + 1, node.end - 1)
          },
        }).visit(parseSync(file, source).program)
        for (const [offset, key] of [...marks].toSorted(([left], [right]) => right - left))
          source = source.slice(0, offset) + '«' + key + '»' + source.slice(offset)
        return source
      },
    }
  }
  const marker = /«(\d+)»/g
  function locate(marked: string, line: number, column: number) {
    const lines = marked.split('\n')
    const text = lines[line - 1] ?? ''
    let position = 1
    let location: string | undefined
    let previous = 0
    for (const match of text.matchAll(marker)) {
      position += match.index - previous
      if (location && position > column) break
      location = locations[Number(match[1])]
      previous = match.index + match[0].length
    }
    // A single quoted string can contain several escaped newlines (the GLSL precision header).
    if (!location) {
      const previousLine = lines.slice(0, line - 1).findLast((entry) => entry.includes('«'))
      const last = [...(previousLine ?? '').matchAll(marker)].at(-1)
      if (last) return locations[Number(last[1])]
    }
    return location
  }
  return { plugin, locate, unmark: (marked: string) => marked.replace(marker, '') }
}
