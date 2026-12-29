import { copyScreens } from '../../packages/create-automata/src/lib/shared.ts'
import { expect } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export function packedGame(extension: string) {
  const cwd = mkdtempSync(join(extension, 'game-'))
  const binary = join(extension, 'node_modules/@automataframework/tools/dist/bin.js')
  const read = (file: string) => readFileSync(join(cwd, file), 'utf8')
  function write(file: string, data: string) {
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), data)
  }
  for (const folder of ['src', 'public', 'messages']) {
    cpSync(join(import.meta.dir, '../../packages/create-automata/template', folder), join(cwd, folder), {
      recursive: true,
    })
  }
  copyScreens(cwd)
  for (const file of ['extension.json', 'index.ts', 'bend.ts', 'tools.ts'])
    write('extensions/score/' + file, readFileSync(join(extension, file), 'utf8'))
  write('index.html', '<script type="module" src="./src/main.ts"></script>')
  write(
    'src/main.ts',
    "import {extensions} from '../extensions/index.ts'; document.title=JSON.stringify(extensions.map(item=>item.offers))",
  )
  const manifest = JSON.parse(
    read('public/automata.json').replaceAll('__ID__', 'survival').replaceAll('__TITLE__', 'Survival'),
  )
  manifest.content.push({ id: 'target', kind: 'scoreGoal', path: 'goals/target.json' })
  write('public/automata.json', JSON.stringify(manifest))
  write('score/points.txt', '5')
  function cli(args: string[], status = 0, input?: string) {
    const result = spawnSync('node', [binary, ...args], { cwd, encoding: 'utf8', input, timeout: 20000 })
    expect(result.status, args.join(' ') + '\n' + result.stdout + result.stderr).toBe(status)
    return result.stdout.trim()
  }
  function tools() {
    const request = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }
    const reply = cli(['mcp'], 0, JSON.stringify(request) + '\n')
    return JSON.parse(reply).result.tools.map((tool: { name: string }) => tool.name)
  }
  return { cwd, read, write, cli, tools, binary }
}

export async function watchGoal(game: ReturnType<typeof packedGame>) {
  // Observe Vite receiving the output itself, so the assertion cannot pass before the file event.
  game.write(
    'vite.config.ts',
    `import { resolve } from 'node:path'
    export default { plugins: [{
    name: 'observe-goal',
    configureServer(server) {
      // Vite can signal ready before the watcher reaches the input and output directories.
      const poll = setInterval(() => {
        const watched = Object.entries(server.watcher.getWatched())
        const watches = (directory, file) =>
          watched.some(([path, files]) => resolve(path) === resolve(directory) && files.includes(file))
        if (!watches('score', 'points.txt') || !watches('public/goals', 'target.json')) return
        clearInterval(poll)
        console.log('watching goals')
      }, 10)
      server.httpServer.once('close', () => clearInterval(poll))
      server.watcher.on('change', file => {
        if (file.endsWith('target.json')) setImmediate(() => console.log('observed output'))
      })
    }
  }] }`,
  )
  const server = Bun.spawn(['node', game.binary, 'dev', '--no-qr'], {
    cwd: game.cwd,
    stdout: 'pipe',
    stderr: 'inherit',
  })
  const lines: string[] = []
  let watching = false
  let listening = false
  const deadline = setTimeout(() => server.kill(), 15000)
  try {
    const stream = server.stdout.pipeThrough(new TextDecoderStream())
    let pending = ''
    for await (const chunk of stream) {
      const messages = (pending + chunk).split('\n')
      pending = messages.pop()!
      for (const line of messages) {
        if (line === 'watching goals') watching = true
        if (line.startsWith('http://127.0.0.1:')) listening = true
        if (watching && listening) {
          game.write('score/points.txt', '8')
          watching = false
        }
        if (line.startsWith('score-goal ')) lines.push(line)
        if (line === 'observed output') return lines
      }
    }
    throw Error('Dev stopped before watching the generated goal.')
  } finally {
    clearTimeout(deadline)
    server.kill()
    await server.exited
  }
}
