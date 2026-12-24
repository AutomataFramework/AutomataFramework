import { expect, test } from 'bun:test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { savePipelines } from '../../../src/play-commands/pipelines.ts'
import { templateGame } from '../../lib/tools.ts'

for (const file of ['automata.json', 'config/pipelines.json']) {
  test(`saving pipelines reports malformed ${file} without changing either file`, () => {
    const cwd = templateGame()
    const folder = join(cwd, 'public')
    const list = join(folder, 'automata.json')
    const pipelines = join(folder, 'config/pipelines.json')
    writeFileSync(join(folder, file), '{\n  broken\n}')
    const before = readFileSync(list, 'utf8')
    expect(savePipelines(cwd, [])).toEqual({
      ok: false,
      problems: [{ file, line: 2, message: expect.any(String), fix: expect.any(String) }],
    })
    expect(readFileSync(list, 'utf8')).toBe(before)
    if (file === 'automata.json') expect(existsSync(pipelines)).toBe(false)
    else expect(readFileSync(pipelines, 'utf8')).toBe('{\n  broken\n}')
  })
}
