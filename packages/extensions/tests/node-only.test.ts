import { expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { parseSync, Visitor } from 'rolldown/utils'

const browserName =
  /^(window|document|navigator|sessionStorage|AudioContext|Gamepad|localStorage|requestAnimationFrame)$/
function browserReferences(code: string) {
  const { program, errors } = parseSync('entry.js', code)
  expect(errors).toEqual([])
  const names: string[] = []
  const check = (name: string) => {
    if (browserName.test(name)) names.push(name)
  }
  new Visitor({
    Identifier({ name }) {
      check(name)
    },
    MemberExpression({ computed, property }) {
      if (computed && property.type === 'Literal' && typeof property.value === 'string') check(property.value)
    },
  }).visit(program)
  return names
}

test('a window in map data is distinct from access to browser globals', () => {
  expect(browserReferences("const openings = ['door', 'window']")).toEqual([])
  expect(browserReferences("window.location; globalThis['window']; document.body")).toEqual([
    'window',
    'window',
    'document',
  ])
})

const entries = join(import.meta.dir, '../src/entries')
for (const file of readdirSync(entries).filter((name) => name.endsWith('.ts'))) {
  test(`${file} runs in Node without the shell or UI`, async () => {
    const build = await Bun.build({
      entrypoints: [join(entries, file)],
      target: 'node',
      external: ['zod'],
      plugins: [
        {
          name: 'headless',
          setup(builder) {
            builder.onResolve(
              { filter: /^(svelte|@automataframework\/shell)(\/|$)|\/ui[-/]|\.svelte$/ },
              ({ path }) => {
                throw new Error(`Headless entry imports ${path}`)
              },
            )
          },
        },
      ],
    })
    expect(build.success).toBe(true)
    const code = await build.outputs[0]!.text()
    expect(browserReferences(code)).toEqual([])
    execFileSync('node', ['--input-type=module'], { input: code, cwd: entries })
  })
}
