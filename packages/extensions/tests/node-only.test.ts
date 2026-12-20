import { expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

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
    expect(code).not.toMatch(
      /\b(window|document|navigator|sessionStorage|AudioContext|Gamepad|localStorage|requestAnimationFrame)\b/,
    )
    execFileSync('node', ['--input-type=module'], { input: code, cwd: entries })
  })
}
