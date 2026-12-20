import { expect, test } from 'bun:test'
import { readFileSync, globSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const theme = readFileSync(join(root, '../shell/src/features/theme/classes.ts'), 'utf8')
const helpers = new Set(
  [...theme.matchAll(/export (?:function (\w+)|const (\w+) = \([^)]*\): string =>)/g)].map(
    (match) => match[1] ?? match[2],
  ),
)
const names = new Set([...theme.matchAll(/export const (\w+)/g)].map((match) => match[1]))

function kitClass(expression: string) {
  const match = /^classes\.(\w+)(?:\(\s*([\w$]+(?:\.[\w$]+)*)\s*\))?$/.exec(expression.trim())
  if (!match) return false
  const [, name, argument] = match
  return argument ? helpers.has(name) : names.has(name) && !helpers.has(name)
}

function unknownClasses(source: string) {
  const style = [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join('\n')
  const local = new Set([...style.matchAll(/\.([\w-]+)/g)].map((match) => match[1]))
  const markup = source.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '')
  const unknown: string[] = []
  for (const [, directive, quoted, single, expression, bare] of markup.matchAll(
    /\bclass(?::([\w-]+)|\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^}]*)\}|([^\s>]+)))/g,
  )) {
    if (expression && kitClass(expression)) continue
    for (const name of (directive ?? quoted ?? single ?? expression ?? bare ?? '').split(/\s+/))
      if (name && !local.has(name)) unknown.push(name)
  }
  return unknown
}

test('E26 · only kit classes or classes styled in the same component are allowed', () => {
  expect(unknownClasses('<p class={classes.title}></p><p class="own"></p><style>.own { color: red }</style>')).toEqual(
    [],
  )
  expect(unknownClasses('<p class="flex px-4" class:hidden={off}></p>')).toEqual(['flex', 'px-4', 'hidden'])
  expect(unknownClasses("<div class={'grid'}></div>")).not.toEqual([])
  expect(unknownClasses('<div class=grid></div>')).toEqual(['grid'])
  for (const file of globSync('**/*.svelte', { cwd: root, exclude: ['node_modules/**', 'dist/**'] }))
    expect(unknownClasses(readFileSync(join(root, file), 'utf8')), file).toEqual([])
})

test('E26 · only exported helpers can produce a class from a state value', () => {
  for (const expression of ['classes.pip(true)', 'classes.save(row.main)', 'classes.pip(on)'])
    expect(unknownClasses(`<span class={${expression}}></span>`)).toEqual([])
  for (const expression of [
    'classes.grid(on)',
    'classes.title(on)',
    'classes.pip',
    "classes.pip('flex')",
    "classes.pip(on) + ' px-4'",
    'classes.save(on) || classes.unknown(on)',
  ])
    expect(unknownClasses(`<span class={${expression}}></span>`)).not.toEqual([])
})
