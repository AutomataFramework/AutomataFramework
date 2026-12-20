import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')

test('UI entries compile with the external kit and leave headless entries independent', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'ui-build-'))
  try {
    symlinkSync(join(root, 'node_modules'), join(cwd, 'node_modules'), 'junction')
    for (const file of ['package.json', 'vite.config.ts']) copyFileSync(join(root, file), join(cwd, file))
    writeFileSync(
      join(cwd, 'tsconfig.build.json'),
      JSON.stringify({
        extends: join(root, 'tsconfig.build.json'),
        compilerOptions: { rootDir: 'src', outDir: 'dist' },
        include: ['src'],
      }),
    )
    mkdirSync(join(cwd, 'src/entries/ui'), { recursive: true })
    writeFileSync(join(cwd, 'src/entries/score.ts'), 'export const score = 42')
    writeFileSync(
      join(cwd, 'src/entries/ui/score.ts'),
      `
      import type { Component } from 'svelte'
      import Score from './Score.svelte'
      export const view: Component = Score
    `,
    )
    writeFileSync(
      join(cwd, 'src/entries/ui/Score.svelte'),
      `
      <script>import { classes } from '@automataframework/shell/kit'</script>
      <p class={classes.title}>Score</p>
    `,
    )

    execFileSync('pnpm', ['run', 'build'], { cwd })
    const output = (file: string) => readFileSync(join(cwd, 'dist/entries', file), 'utf8')
    expect(output('ui/score.js')).toContain('svelte/internal/client')
    expect(output('ui/score.js')).toContain('@automataframework/shell/kit')
    expect(output('ui/score.d.ts')).toContain('view: Component')
    expect(output('score.d.ts')).toContain('score = 42')
    expect(output('score.js')).not.toMatch(/svelte|@automataframework\/shell/)
    expect(
      execFileSync(
        'node',
        ['--input-type=module', '-e', "import { score } from './dist/entries/score.js'; console.log(score)"],
        { cwd, encoding: 'utf8' },
      ),
    ).toBe('42\n')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
