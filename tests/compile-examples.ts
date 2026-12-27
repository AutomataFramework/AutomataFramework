import { expect } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { globSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { typescriptBlocks } from '../scripts/typescript-blocks.ts'
import { context } from './docs-context.ts'

export function compileExamples(files: string[]) {
  const folder = mkdtempSync(resolve('node_modules/docs-'))
  try {
    const paths: Record<string, string[]> = {}
    for (const file of globSync('packages/*/package.json')) {
      const manifest = JSON.parse(readFileSync(file, 'utf8'))
      for (const [suffix, entry] of Object.entries<string | { types: string }>(manifest.exports ?? {})) {
        if (typeof entry !== 'string') paths[manifest.name + suffix.slice(1)] = [resolve(file, '..', entry.types)]
      }
    }
    for (const file of files) {
      const label = file
        .replaceAll('\\', '/')
        .replace(/^packages\//, '')
        .replace('/README.md', '')
        .replaceAll('/', '_')
      let index = 0
      for (const code of typescriptBlocks(readFileSync(file, 'utf8'))) {
        const name = label + '-' + ++index
        writeFileSync(
          join(folder, name + '.ts'),
          (file.startsWith('packages') || file.startsWith('skills/') ? context(name) : '') + code + '\nexport {}\n',
        )
      }
      if (file === 'README.md' || file === 'docs/cheatsheet.md') expect(index, file).toBeGreaterThan(0)
    }
    const project = join(folder, 'tsconfig.json')
    writeFileSync(
      project,
      JSON.stringify({ extends: '../../tsconfig.json', compilerOptions: { paths }, include: ['*.ts'] }),
    )
    const run = spawnSync('node', ['node_modules/typescript/bin/tsc', '-p', project, '--pretty', 'false'], {
      encoding: 'utf8',
    })
    expect(run.status, run.stdout + run.stderr).toBe(0)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
