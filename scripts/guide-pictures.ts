import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const [preview, only] = process.argv.slice(2)
if (!preview) throw Error('Pass the output directory from scripts/preview.ts build and optionally a state name.')
const states: Record<string, { game: string; size: string; tick: number }> = JSON.parse(
  readFileSync('docs/guides/states.json', 'utf8'),
)
if (only && !Object.hasOwn(states, only)) throw Error('Unknown state ' + only)
for (const [name, state] of Object.entries(states)) {
  if (only && name !== only) continue
  const cwd = mkdtempSync(join(tmpdir(), 'guide-'))
  try {
    const dist = join(cwd, 'dist')
    cpSync(join(preview, state.game), dist, { recursive: true })
    // Standalone demos signal their first draw on the canvas instead of opening the shell.
    const ready = state.game === 'hd2d' ? 'data-look' : state.game === 'lit2d' ? 'data-renderer' : undefined
    if (ready) {
      const file = join(dist, 'index.html')
      const bridge = `<script>
 function firstFrame() {
 if (!document.querySelector('canvas[${ready}]')) return requestAnimationFrame(firstFrame)
 requestAnimationFrame(() => { window.__automata = {ready:true,state:()=>({tick:0})} })
 }
 requestAnimationFrame(firstFrame)
 </script>`
      writeFileSync(file, readFileSync(file, 'utf8').replace('</body>', bridge + '</body>'))
    }
    const picture = name + '.png'
    execFileSync(
      'node',
      [
        resolve('packages/tools/dist/bin.js'),
        'shot',
        '--tick',
        String(state.tick),
        '--size',
        state.size,
        '--file',
        picture,
      ],
      { cwd, stdio: 'inherit' },
    )
    cpSync(join(cwd, picture), join('docs/guides/pictures', picture))
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
