import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bundle } from '../tests/lib/bundle.ts'

const cwd = mkdtempSync(join(tmpdir(), 'filter-shots-'))
const dist = join(cwd, 'dist')
const output = 'docs/superpowers/audits/a-25-frames'
try {
  mkdirSync(output, { recursive: true })
  await bundle('scripts/a-25-scene.ts', dist)
  for (const dimension of ['2d', '3d'])
    for (const name of ['off', 'crt', 'lcd']) {
      writeFileSync(
        join(dist, 'index.html'),
        `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}</style><script type="module">import {still} from './main.js';await still('${dimension}','${name}')</script>`,
      )
      for (const size of ['computer-1920', 'phone-390']) {
        const file = dimension + '-' + name + '-' + size + '.png'
        execFileSync(
          process.execPath,
          [resolve('packages/tools/dist/bin.js'), 'shot', '--size', size, '--file', file],
          { cwd, stdio: 'inherit', env: { ...process.env, AUTOMATA_SOFTWARE_GL: '1' } },
        )
        const png = readFileSync(join(cwd, file))
        const [width, height] = size === 'phone-390' ? [1170, 2532] : [1920, 1080]
        if (png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height)
          throw Error('Unexpected size for ' + file)
        writeFileSync(join(output, file), png)
      }
    }
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
