import { strict as assert } from 'node:assert'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { chromium } from '@playwright/test'
import { createServer, type Plugin } from '../packages/shell/tests/lib/starter-server.ts'
import { previewSession } from '../packages/tools/src/dev/session.ts'
import { create } from '../packages/create-automata/src/index.ts'
import { copyStarterFigures } from './preview.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import { buildEnvironment, coarseBakeProfile } from './environment-examples.ts'
import type { RemoteClient, Json } from '@automataframework/core'

const packages = resolve('packages')
const fixture = mkdtempSync(resolve('packages/shell/dist/remote-'))
const browser = await chromium.launch(chromium3DLaunchOptions())
async function readOnlySocket() {
  writeFileSync(join(fixture, 'probe.js'), "export * from 'virtual:automata-socket'")
  const session = previewSession(0, true, false, () => {})
  const server = await createServer({
    root: fixture,
    cacheDir: join(fixture, '.vite-probe'),
    configFile: false,
    plugins: [session.plugin as Plugin],
    server: { host: '127.0.0.1', port: 0, fs: { allow: [fixture] } },
    logLevel: 'error',
  })
  const page = await browser.newPage()
  try {
    await server.listen()
    const origin = new URL(server.resolvedUrls!.local[0]!).origin
    await page.route('**/probe', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Socket test</title>' }),
    )
    await page.goto(origin + '/probe')
    const token = server.config.webSocketToken
    const refused = (value: string) =>
      page.evaluate(
        (secret) =>
          new Promise<boolean>((done) => {
            const socket = new WebSocket('ws://' + location.host + '/?automataRemote=tool&token=' + secret, 'vite-hmr')
            socket.addEventListener('open', () => {
              socket.close()
              done(false)
            })
            socket.addEventListener('error', () => done(true))
          }),
        value,
      )
    assert.ok(await refused(token), 'A socket with no preview session was accepted')
    await page.goto(session.address(origin).replace('/?automata=', '/probe?automata='))
    assert.ok((await page.context().cookies()).some((cookie) => cookie.name === 'automata_0'))
    const exports = await page.evaluate(async (path) => Object.keys(await import(path)), '/probe.js')
    assert.deepEqual(exports, ['connectGame', 'socketPort'])
    assert.ok(await refused(''), 'A socket with no Vite token was accepted')
    const code = await page.evaluate(async (secret) => {
      function open(side: string) {
        const socket = new WebSocket(
          'ws://' + location.host + '/?automataRemote=' + side + '&token=' + secret,
          'vite-hmr',
        )
        return new Promise<WebSocket>((done, fail) => {
          socket.addEventListener('open', () => done(socket))
          socket.addEventListener('error', () => fail(Error('Failed to connect ' + side)))
        })
      }
      const game = await open('game')
      const tool = await open('tool')
      try {
        return await new Promise<number>((done, fail) => {
          game.addEventListener('message', (event) => {
            if (JSON.parse(event.data).method) fail(Error('Write reached the game'))
          })
          tool.addEventListener('message', (event) => {
            const message = JSON.parse(event.data)
            if (message.id === 1) done(message.error?.code)
          })
          tool.send(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'content.submit', params: {} }))
        })
      } finally {
        tool.close()
        game.close()
      }
    }, token)
    assert.equal(code, -32001)
    console.log('Shared socket refused missing credentials and writes without --allow-writes')
  } finally {
    await page.close()
    await server.close()
  }
}
async function checkReconnect(root: string, address: string) {
  writeFileSync(
    join(root, 'reconnect.html'),
    `<script type="module">
    import {engineFor,openRenderer} from '@automataframework/core'
    const {plan} = await engineFor({}).build()
    const sockets = window.sockets = []
    window.WebSocket = class extends WebSocket {
      constructor(url, protocol) {
        const attempt = new URL(url)
        if (!sockets.length) attempt.searchParams.delete('token')
        super(attempt, protocol)
        sockets.push(this)
      }
    }
    window.renderer = await openRenderer(plan, {parent: document.body})
  </script>`,
  )
  const page = await browser.newPage()
  try {
    await page.clock.install()
    await page.goto(address.replace('/?automata=', '/reconnect.html?automata='))
    await page.waitForFunction(() => (window as any).sockets?.[1]?.readyState === WebSocket.OPEN)
    await page.evaluate(() => (window as any).renderer.destroy())
    await page.waitForFunction(() => (window as any).sockets[1].readyState === WebSocket.CLOSED)
    await page.clock.fastForward(1000)
    assert.equal(await page.evaluate(() => (window as any).sockets.length), 2)
    console.log('The game reconnected after a failed handshake and stopped on renderer disposal')
  } finally {
    await page.close()
  }
}
async function starter(deep: boolean) {
  const root = join(fixture, deep ? 'deep' : 'flat')
  create(root, join(packages, 'create-automata', deep ? 'template-3d' : 'template'), '0.0.1')
  mkdirSync(join(root, 'tests/states'), { recursive: true })
  mkdirSync(join(root, 'plays'), { recursive: true })
  writeFileSync(
    join(root, 'tests/states/walk.json'),
    JSON.stringify({ format: 1, id: 'walk', kind: 'testState', label: 'Walk', from: { play: 'walk', tick: 2 } }),
  )
  writeFileSync(
    join(root, 'plays/walk.json'),
    JSON.stringify({
      format: 1,
      id: 'walk',
      game: '',
      build: '',
      players: 1,
      seed: 1,
      runs: [[3, [{ down: [], sticks: {} }]]],
      end: { tick: 3, hash: '' },
    }),
  )
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  for (const name of [
    'core',
    'shell',
    '2d',
    'extensions',
    'tools',
    ...(deep ? ['3d', 'base-figures', 'world-builder'] : []),
  ])
    symlinkSync(join(packages, name), join(modules, name), 'junction')
  if (deep) {
    copyStarterFigures(join(root, 'public'))
    const made = buildEnvironment(root, 'room', coarseBakeProfile)
    if (!made.ok) throw Error(made.problems[0]!.message)
  }
  const entry = join(root, 'src/main.ts')
  writeFileSync(
    entry,
    readFileSync(entry, 'utf8').replace(
      'startGame(game)',
      `
    import {connectRemote,developModule,monitor,serveRemote,messagePort} from '@automataframework/core'
    import {directorModule} from '@automataframework/extensions/director'
    import {socketPort} from 'virtual:automata-socket'
    const director=directorModule({director:{format:1,kind:'director',id:'story',phases:[{id:'day'}]},
      sequences:[{format:3,kind:'sequence',id:'walk',steps:[{id:'first',type:'wait',ticks:3},{id:'last',type:'wait',ticks:5}]}]})
    const develop=developModule({monitors:[{id:'busy',label:'Busy',type:'graph'}]})
    const observe={name:'probe',build(engine){engine.systems({onTick:[simulation=>monitor(simulation,'busy',1)],
      onPrepare:[view=>{
        const coin=view.content('${deep ? 'scene3D' : 'scene2D'}','yard').objects.find(item=>item.id==='coin')
        window.coin=(coin.position3D??coin.position2D).x
      }]})},
      async openRenderer(renderer){window.serve=port=>serveRemote(renderer,port)}}
    Object.assign(window,{connectRemote,socketPort,messagePort})
    startGame({...game,modules:[...game.modules,director,develop,observe]})
  `,
    ),
  )
  writeFileSync(
    join(root, 'src/peer.ts'),
    `
    import {connectRemote,messagePort} from '@automataframework/core'
    export function peer(token){return connectRemote(messagePort(parent,{origin:parent.location.origin,token}))}
  `,
  )
  const session = previewSession(0, true, true, () => {})
  const server = await createServer({
    root,
    cacheDir: join(root, '.vite-starter'),
    plugins: [session.plugin as Plugin],
    server: { host: '127.0.0.1', port: 0, fs: { allow: [resolve('.')] } },
    logLevel: 'error',
  })
  const page = await browser.newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 250))
  })
  try {
    await server.listen()
    const origin = new URL(server.resolvedUrls!.local[0]!).origin
    assert.equal((await fetch(origin)).status, 403)
    if (!deep) await checkReconnect(root, session.address(origin))
    await page.goto(session.address(origin))
    await page.waitForFunction(() => (window as any)['__automata']?.ready)
    if (deep) await page.getByText('Click to try', { exact: true }).click()
    await page.waitForFunction(() => {
      const api = (window as any)['__automata']
      document.querySelector<HTMLElement>('.automata-shell .modal button.primary')?.click()
      if (api.started && api.screen() === 'menu') api.send('new-game')
      return api.state()?.tick > 1
    })
    const viteToken = server.config.webSocketToken
    const result = await page.evaluate(
      async ({ is3D: deepGame, token }) => {
        const tools = window as any
        const url = new URL('/', location.origin)
        url.protocol = 'ws:'
        url.searchParams.set('token', token)
        url.searchParams.set('automataRemote', 'tool')
        const socket = new WebSocket(url, 'vite-hmr')
        await new Promise<void>((done, fail) => {
          socket.addEventListener('open', () => done())
          socket.addEventListener('error', fail)
        })
        const client: RemoteClient = tools.connectRemote(tools.socketPort(socket))
        const { call } = client
        await call('time.pause')
        const hash = await call('simulation.hash')
        if (hash !== tools['__automata'].hash()) throw Error('Hash differs')
        const frame = document.createElement('iframe')
        document.body.append(frame)
        const child = frame.contentWindow as any
        const { peer } = await child.eval("import('/src/peer.ts')")
        const base = { origin: location.origin, token: 'test' }
        let authorized = false
        const source = tools.messagePort(child, { ...base, guard: (action: string) => authorized && action === 'read' })
        tools.serve(source)
        const guest: RemoteClient = peer('test')
        const refusal = await guest.call('time.step').then(
          () => false,
          () => true,
        )
        if (!refusal) throw Error('Unauthenticated call was accepted.')
        child.eval(
          "parent.postMessage({message:JSON.stringify({jsonrpc:'2.0',id:10,method:'time.step'}),bytes:[]},parent.location.origin)",
        )
        authorized = true
        if ((await guest.call('simulation.hash')) !== hash) throw Error('Frame changed the tick')
        const wrong = peer('wrong')
        void wrong.call('time.step').catch(() => {})
        if ((await guest.call('simulation.hash')) !== hash) throw Error('Wrong token was accepted')
        const photo = await guest.callForBytes('render.capture', { size: { width: 16, height: 16 }, format: 'raw' })
        if (photo.bytes[0]?.byteLength !== 1024) throw Error('Missing transferred bytes')
        const file = 'content/yard.json'
        const transaction = {
          id: 'one',
          base: 0,
          label: 'Move',
          author: 'test',
          ops: [
            {
              op: 'set',
              file,
              path: ['objects', { id: 'coin' }, deepGame ? 'position3D' : 'position2D', 'x'],
              from: deepGame ? 0.33 : 260,
              to: 5,
            },
          ],
        }
        const closed = new Promise<void>((done) => source.onClose(done))
        const shell = document.querySelector('.automata-shell')!
        const originalClasses = shell.className
        const issues = await guest.call('screens.check', { sizes: ['phone'], languages: ['en'] })
        if (!Array.isArray(issues)) throw Error('Missing screen report')
        await guest.call('access.preview', { textSize: 2 })
        if (!shell.classList.contains('text-2')) throw Error('Missing text preview')
        const oldCoin = tools.coin
        await guest.call('content.preview', transaction)
        if (tools.coin !== 5 || oldCoin === 5) throw Error('Preview did not redraw the moved coin')
        guest.close()
        await closed
        if (shell.className !== originalClasses) throw Error('Text preview survived disconnect')
        if (tools.coin !== oldCoin || hash !== (await call('simulation.hash')))
          throw Error('Close did not restore the preview')

        wrong.close()
        frame.remove()
        const order = await call('plan.order')
        const kinds = await call('plan.kinds')
        const schema = await call('plan.schema', deepGame ? 'scene3D' : 'scene2D')
        const actions = await call('plan.actions')
        const view = await call('render.look')
        const position = deepGame ? { x: 2, y: 0, z: 2 } : { x: 25, y: 21 }
        await call('input.hold', [{ down: [], sticks: {} }])
        await call('input.command', { name: 'test' })
        await call('develop.place', position)
        await call('develop.trigger', { event: 'teleported' })
        await call('develop.startSequence', { id: 'walk' })
        const samples: Json[] = []
        client.on('develop.monitors', (value) => samples.push(value))
        await call('time.step')
        await call('input.hold', null)
        const snapshot = await call('time.snapshot')
        const state = await call('simulation.state')
        await call('time.step', 2)
        await call('time.seek', (state as { tick: number }).tick)
        await call('time.restore', snapshot)
        const query = await call('simulation.query')
        await call('simulation.entity', (query as { entity: number }[])[0]?.entity ?? 0)
        await call('simulation.rules')
        await call('inspect.changes')
        await call('director.state')
        await call('sequence.breakpoints', [['last']])
        await call('sequence.step')
        const runs = await call('sequence.state')
        await call('sequence.continue')
        await call('time.pause')
        const play = await call('time.play')
        const original = await call('content.read', file)
        await call('content.graph')
        const before = await call('simulation.hash')
        const preview = await call('content.preview', transaction)
        await call('content.swapPaused', transaction)
        await call('content.cancelPreview')
        if (before !== (await call('simulation.hash'))) throw Error('Preview moved the simulation')
        const submitted = await call('content.submit', transaction)
        const recorded = (await call('time.play')) as { edits?: unknown[] }
        if (recorded.edits?.length !== 1) throw Error('Expected one transaction in the recording')
        const undone = await call('content.undo')
        if (JSON.stringify(original) !== JSON.stringify(await call('content.read', file)))
          throw Error('Undo changed the file')
        await call('content.preview', transaction)
        await call('time.step')
        await call('content.cancelPreview')
        if (((await call('time.play')) as { edits: unknown[] }).edits.length !== 4)
          throw Error('Playback lost a preview or its inverse')
        const camera = {
          position3D: { x: 0, y: 8, z: 0 },
          target3D: { x: 0, y: 0, z: 0 },
          up3D: { x: 0, y: 0, z: -1 },
          near: 0.1,
          far: 30,
          projection: { type: 'orthographic', height: 8 },
        }
        await call('view.camera', deepGame ? camera : { position2D: { x: 10, y: 10 }, zoom: 2 })
        await call('view.release')
        await call('view.uncovered', null)
        await call('view.panes', [
          {
            id: 'copy',
            area: { left: 0, top: 0, width: 96, height: 96 },
            view: { type: 'plan', camera },
            resolution: 1,
            framesPerSecond: 30,
            show: [],
          },
        ])
        await call('view.cutAt', { pane: 'copy', height: 2 })
        await call('view.overlay', { marks: [] })
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        await call('view.shapes', { pane: 'copy' })
        await call('render.trace')
        await call('render.pick', { pane: 'copy', x: 30, y: 30, layers: ['object'] })
        const raw = await client.callForBytes('render.capture', { pane: 'copy', format: 'raw' })
        await call('view.panes', null)
        const png = await client.callForBytes('render.capture', { size: { width: 64, height: 64 } })
        await call('log.subscribe')
        await call('time.stop')
        if (((await call('time.snapshot')) as { tick: number }).tick !== 0)
          throw Error('Stop did not leave the game at tick zero')
        await call('time.preset', 'walk')
        if (((await call('time.snapshot')) as { tick: number }).tick !== 2) throw Error('Preset did not reach its tick')
        await call('time.preset', {
          id: 'begin',
          kind: 'testState',
          format: 1,
          label: 'Begin',
          from: { start: { seed: 1, players: 1 } },
        })
        await call('time.resume')
        client.close()
        return {
          order,
          kinds: !!kinds,
          schema: !!schema,
          actions: !!actions,
          view,
          samples,
          runs,
          play: !!play,
          preview,
          submitted,
          undone,
          raw: raw.bytes[0]?.byteLength,
          png: Array.from(new Uint8Array(png.bytes[0]!).slice(0, 4)),
        }
      },
      { is3D: deep, token: viteToken },
    )
    assert.deepEqual(result.png, [137, 80, 78, 71])
    assert.equal(result.raw, 96 * 96 * 4)
    assert.ok(result.samples.length)
    for (const answer of [result.preview, result.submitted, result.undone])
      assert.equal((answer as { ok: boolean }).ok, true, JSON.stringify(answer))
    assert.ok(
      result.view &&
        typeof result.view === 'object' &&
        'lowered' in result.view &&
        (!deep || 'globalUniforms' in result.view),
    )
    assert.deepEqual(errors, [])
    console.log(deep ? '3D' : '2D', 'starter passed')
  } catch (error) {
    console.error(errors.slice(0, 5), (await page.locator('body').innerText()).slice(0, 350))
    throw error
  } finally {
    await page.close()
    await server.close()
  }
}
try {
  await readOnlySocket()
  await starter(false)
  await starter(true)
} finally {
  await browser.close()
  rmSync(fixture, { recursive: true, force: true })
}
