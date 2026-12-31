// Criterion 20, as far as P1 can: pack the packages, install them outside the repo, make a game with one line,
// check it, build it, play it, save it, load it and play it to a win, then put it on a link against a stand-in GitHub.
// The game starts with startGame and the shell (C7 of the full integration spec), the words a newcomer adds in Spanish
// show after a language switch, with no Paraglide setup in the game's folder (C8), and the whole walk passes on the
// small phone, the tablet and the computer (C10, FI-2).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { type Server, type ServerResponse, createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { type Page, expect, test } from '@playwright/test'
import { looksApart } from '../../../shell/tests/lib/fixture.ts'
import { withStarterBuildLock } from '../lib/export-starters.ts'
import { commandLimit, journeyLimit, runWithin, runWithinInBackground } from '../lib/run-within.ts'

// Playwright runs from the folder that holds playwright.config.ts, the repo's root.
const repo = process.cwd()
const names = ['art', 'core', '2d', 'shell', 'tools', 'create-automata']
const work = mkdtempSync(join(tmpdir(), 'newcomer-'))
// Each command has a limit, so a stalled one fails by itself, named, inside the CI piece's time.
const run = runWithin

const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' }

/** Serves a folder under a prefix, the way GitHub Pages serves a game at /my-game/. */
function servePages(dir: string, prefix: string): Promise<Server> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://x').pathname
    if (!path.startsWith(prefix)) return void response.writeHead(404).end()
    const file = join(dir, path.slice(prefix.length) || 'index.html')
    const target = existsSync(file) && !file.endsWith('/') ? file : join(file, 'index.html')
    if (!existsSync(target)) return void response.writeHead(404).end()
    response.writeHead(200, { 'content-type': types[extname(target)] ?? 'application/octet-stream' })
    response.end(readFileSync(target))
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)))
}

/**
 * Answers what the shell asks before play, one question at a time: a dialog's main button, and on the language screen
 * the language named (when one is), then its main button. Done once the game is playing.
 */
async function answerFirstQuestions(page: Page, language?: string): Promise<void> {
  for (let tries = 0; tries < 60; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one question at a time, looking after each
    const now = await page.evaluate(() => ({
      started: (window as any)['__automata'].started as boolean,
      screen: (window as any)['__automata'].screen() as string,
      modal: document.querySelector('.automata-shell .modal button.primary') !== null,
    }))
    if (now.modal)
      // oxlint-disable-next-line no-await-in-loop
      await page.locator('.automata-shell .modal button.primary').dispatchEvent('click')
    else if (now.screen === 'pick-language') {
      // oxlint-disable-next-line no-await-in-loop
      if (language) await page.getByRole('radio', { name: language }).dispatchEvent('click')
      // oxlint-disable-next-line no-await-in-loop
      await page.locator('.automata-shell button.primary').last().dispatchEvent('click')
    } else if (now.started) return
    // Two drawn frames, so the next question has shown.
    // oxlint-disable-next-line no-await-in-loop
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  }
  throw new Error('The questions before play never ended.')
}

/**
 * Starts the built `automata mcp` on Node in `cwd`, as an agent would, sends `requests` one per line, and gives back
 * everything it printed on standard output once every request with an id has its answer. It fails past the limit,
 * saying what it printed.
 */
function talkToMcp(cwd: string, requests: object[]): Promise<{ out: string; errors: string }> {
  const waiting = new Set(requests.flatMap((request) => ('id' in request ? [request.id] : [])))
  return new Promise((done, fail) => {
    const settings = JSON.parse(readFileSync(join(cwd, '.mcp.json'), 'utf8'))
    const { command, args } = settings.mcpServers.automata
    // The installed game must load its own packages without pnpm's workspace search path.
    const server = spawn(command, args, {
      cwd,
      env: { ...process.env, NODE_PATH: undefined },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let out = ''
    let errors = ''
    const timer = setTimeout(() => {
      server.kill('SIGKILL')
      fail(new Error(`automata mcp did not answer in ${commandLimit / 1000} s.\n${out}\n${errors}`))
    }, commandLimit)
    server.stderr.on('data', (chunk) => (errors += chunk))
    server.stdout.on('data', (chunk) => {
      out += chunk
      for (const line of out.split('\n'))
        if (line.trim() !== '')
          try {
            waiting.delete((JSON.parse(line) as { id?: unknown }).id)
          } catch {
            // A line that is not JSON is the failure the caller looks for; it is kept in `out`.
          }
      if (waiting.size === 0) {
        clearTimeout(timer)
        server.stdin.end()
        done({ out, errors })
      }
    })
    server.on('error', fail)
    for (const request of requests) server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...request })}\n`)
  })
}

type Point = { x: number; y: number }
type Yard = { player: Point; coin: Point; reached: number }

/** The starter's goal line, as it ships in English and as the newcomer writes it in Spanish. */
const howToPlay = {
  en: 'Walk the white square onto the yellow one, three times.',
  es: 'Lleva el cuadrado blanco hasta el amarillo, tres veces.',
}

/** Waits until the game shows the flow state `name`. */
const screenIs = (page: Page, name: string): Promise<unknown> =>
  page.waitForFunction((which) => (window as any)['__automata'].screen() === which, name)

/** How many yellow squares the game says were reached. */
const reached = (page: Page): Promise<number> =>
  page.evaluate(() => (window as any)['__automata'].state().game.yard.reached as number)

/** Where one of the two squares is, in the game's own pixels. The yellow one is the coin. */
const thing = (page: Page, kind: 'player' | 'coin'): Promise<Point> =>
  page.evaluate((which) => {
    const { x, y } = ((window as any)['__automata'].state().game.yard as Yard)[which]
    return { x, y }
  }, kind)

/** Steer each frame so a slow frame or a late key release cannot leave the next goal off the line of travel. */
async function walkToGoal(page: Page, count: number): Promise<void> {
  await page.evaluate(async (target) => {
    let held = ''
    const key = (type: string) =>
      window.dispatchEvent(new KeyboardEvent(type, { key: held, code: held, bubbles: true }))
    for (;;) {
      const { player, coin, reached: now } = (window as any)['__automata'].state().game.yard as Yard
      if (now === target) break
      const x = coin.x - player.x
      const y = coin.y - player.y
      const next = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowDown' : 'ArrowUp'
      if (held !== next) {
        if (held) key('keyup')
        held = next
        key('keydown')
      }
      // oxlint-disable-next-line no-await-in-loop -- read the new positions after each frame
      await new Promise(requestAnimationFrame)
    }
    if (held) key('keyup')
  }, count)
}

/** The middle of a thing's 16 by 16 square, on the page. */
const onScreen = (page: Page, kind: 'player' | 'coin'): Promise<[number, number]> =>
  page.evaluate((which) => {
    const api = (window as any)['__automata']
    const at = (api.state().game.yard as Yard)[which]
    // The canvas fills the game's box and shows the view (step 10c): its left edge is the view's left, to within a
    // game pixel, so the middle of a 16 px square is found from there.
    const { scale, canvas, view } = api.view() as {
      scale: number
      canvas: { left: number; top: number }
      view: { left: number; top: number }
    }
    return [canvas.left + (at.x + 8 - view.left) * scale, canvas.top + (at.y + 8 - view.top) * scale]
  }, kind)

const reply = (response: ServerResponse) => (status: number, value: unknown) =>
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value))

/** A stand-in for GitHub: records each call, makes bare repos in a folder, and answers like Pages once pushed. */
function standInGithub(bareRoot: string, calls: string[]): Promise<Server> {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://x')
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
      const send = reply(response)
      const sentToken = request.headers.authorization
      if (url.pathname.startsWith('/pages/')) {
        const [, , owner, name] = url.pathname.split('/')
        const bare = join(bareRoot, `${owner}/${name}.git`)
        if (!existsSync(bare)) return send(404, {})
        return send(200, { commit: run(bare, 'git', ['rev-parse', 'main']).trim() })
      }
      calls.push(`${request.method} ${url.pathname} ${body}`.trim())
      if (sentToken !== 'Bearer ghp_standin_token_for_tests_only_000000000') return send(401, {})
      if (request.method === 'GET' && url.pathname === '/api/user') return send(200, { login: 'newcomer' })
      if (request.method === 'GET' && url.pathname.startsWith('/api/repos/')) return send(404, {})
      if (request.method === 'POST' && url.pathname === '/api/user/repos') {
        const { name } = JSON.parse(body) as { name: string }
        mkdirSync(join(bareRoot, 'newcomer'), { recursive: true })
        run(bareRoot, 'git', ['init', '--bare', '-b', 'main', join(bareRoot, `newcomer/${name}.git`)])
        return send(201, { name, full_name: `newcomer/${name}` })
      }
      if (request.method === 'POST' && url.pathname.endsWith('/pages')) return send(201, {})
      return send(404, {})
    })
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)))
}

test('a newcomer makes a game with one line, plays it, and puts it on a link', async ({ page }) => {
  test.setTimeout(journeyLimit)
  // 1. Pack the packages and install them outside the repo.
  const packs = join(work, 'packs')
  mkdirSync(packs)
  await withStarterBuildLock(repo, async () => {
    run(repo, 'pnpm', ['--recursive', '--if-present', 'build'])
    for (const name of names) run(join(repo, 'packages', name), 'pnpm', ['pack', '--pack-destination', packs])
  })
  const tarballs = Object.fromEntries(
    readdirSync(packs).map((file) => [
      file.replace(/-\d+\.\d+\.\d+.*$/, '').replace(/^automataframework-/, ''),
      join(packs, file),
    ]),
  )
  expect(Object.keys(tarballs).toSorted()).toEqual(['2d', 'art', 'core', 'create-automata', 'shell', 'tools'])
  const outside = join(work, 'outside')
  mkdirSync(outside)
  run(outside, 'npm', ['init', '-y'])
  run(outside, 'npm', ['install', '--no-audit', '--no-fund', ...Object.values(tarballs)])

  for (const file of ['LICENSE', 'SOURCE.md'])
    expect(existsSync(join(outside, 'node_modules/@automataframework/art/src/vendor/unfake', file))).toBe(true)
  // 2. One line makes a game.
  run(outside, 'npx', ['--no-install', 'create-automata', 'my-game'])
  const game = join(outside, 'my-game')
  expect(existsSync(join(game, 'public/automata.json'))).toBe(true)

  // The game asks npm for these packages by version; here they come from the tarballs just made.
  const manifest = JSON.parse(readFileSync(join(game, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>
    overrides?: Record<string, string>
  }
  for (const name of ['core', '2d', 'shell', 'tools'])
    manifest.dependencies[`@automataframework/${name}`] = `file:${tarballs[name]}`
  // Nested dependencies use the same local art, core and 2d tarballs.
  manifest.overrides = {
    '@automataframework/art': `file:${tarballs.art}`,
    '@automataframework/core': `file:${tarballs.core}`,
    '@automataframework/2d': `file:${tarballs['2d']}`,
  }
  writeFileSync(join(game, 'package.json'), JSON.stringify(manifest, null, 2))
  run(game, 'npm', ['install', '--no-audit', '--no-fund'])

  // The game starts the one way, with the shell, and has no Paraglide setup of its own.
  expect(readFileSync(join(game, 'src/main.ts'), 'utf8')).toContain('startGame(game)')
  expect(existsSync(join(game, 'project.inlang'))).toBe(false)

  // An agent drives the game through the built `automata mcp`, on Node, from the installed package: it plays twice
  // (both reads go through the loader hook; without it the second would get the first's copy) and checks. Every line it prints on
  // standard output is a JSON message, so nothing else (a Node warning, a log) can break the agent's connection.
  const mcp = await talkToMcp(game, [
    {
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'newcomer', version: '1' } },
    },
    { method: 'notifications/initialized' },
    { id: 2, method: 'tools/call', params: { name: 'play_game', arguments: { ticks: 1 } } },
    { id: 3, method: 'tools/call', params: { name: 'play_game', arguments: { ticks: 1 } } },
    { id: 4, method: 'tools/call', params: { name: 'check_game', arguments: {} } },
  ])
  const said = mcp.out.split('\n').filter((line) => line.trim() !== '')
  const answers = said.map((line) => JSON.parse(line) as { id: number; result?: { isError?: boolean } })
  expect(answers.map((answer) => answer.id).toSorted()).toEqual([1, 2, 3, 4])
  expect(answers.map((answer) => answer.result?.isError ?? false)).toEqual([false, false, false, false])

  // 3. It checks as made: English only, so a new player is asked nothing about language, and its one word says what
  // to do, on the menu of the game as made. Then the newcomer adds Spanish: one line in automata.json, their own word
  // added to the English words, and a Spanish file that says every word the English one does, which the menu and the
  // win screen show. No other setup.
  const installed = join(game, 'node_modules/@automataframework/tools/skills')
  const skills = readdirSync(installed).toSorted()
  const sourceSkills = readdirSync(join(repo, 'packages/tools/skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted()
  expect(skills).toEqual(sourceSkills)
  for (const place of ['.agents/skills', '.claude/skills']) {
    expect(readdirSync(join(game, place)).toSorted()).toEqual(skills)
    for (const skill of skills)
      expect(readFileSync(join(game, place, skill, 'SKILL.md'))).toEqual(
        readFileSync(join(installed, skill, 'SKILL.md')),
      )
  }
  const ready = 'All good. The game is ready to play.'
  expect(run(game, 'npm', ['run', 'check'])).toContain(ready)
  const changed = '.agents/skills/use-the-tools/SKILL.md'
  writeFileSync(join(game, changed), 'old instructions')
  expect(() => run(game, 'npm', ['run', 'check'])).toThrow(changed)
  expect(run(game, 'npm', ['run', 'check', '--', '--fix'])).toContain(ready)
  expect(readFileSync(join(game, changed))).toEqual(readFileSync(join(installed, 'use-the-tools/SKILL.md')))

  const listed = JSON.parse(readFileSync(join(game, 'public/automata.json'), 'utf8')) as { languages: string[] }
  expect(listed.languages).toEqual(['en'])
  expect(existsSync(join(game, 'messages/es.json'))).toBe(false)
  const english = JSON.parse(readFileSync(join(game, 'messages/en.json'), 'utf8')) as Record<string, string>
  expect(english.howToPlay).toBe(howToPlay.en)
  run(game, 'npm', ['run', 'build'])
  const asMade = await servePages(join(game, 'dist'), '/my-game/')
  try {
    await page.goto(`http://127.0.0.1:${(asMade.address() as AddressInfo).port}/my-game/`)
    await page.waitForFunction(() => (window as any)['__automata']?.ready === true)
    await answerFirstQuestions(page)
    await expect(page.locator('.automata-shell').getByText(howToPlay.en)).toBeVisible()
    // Step 7 (C4): built from the packed packages, the shell's words are in Noto Sans, loaded, and the letters are set
    // (WebKit writes the family without quotes).
    const letters = await page.evaluate(() => ({
      set: getComputedStyle(document.documentElement).getPropertyValue('--automata-letters').trim() !== '',
      // From the fonts themselves: document.fonts.check() is true for a family the page never named.
      loaded: [...document.fonts].some(
        (font) => font.family.replaceAll('"', '') === 'Noto Sans' && font.status === 'loaded',
      ),
      title: getComputedStyle(document.querySelector('.automata-shell h1') as Element).fontFamily,
    }))
    expect(letters).toMatchObject({ set: true, loaded: true, title: expect.stringMatching(/^"?Noto Sans"?,/) })
    await page.evaluate(() => localStorage.clear())
  } finally {
    asMade.close()
  }
  writeFileSync(join(game, 'public/automata.json'), JSON.stringify({ ...listed, languages: ['en', 'es'] }, null, 2))
  writeFileSync(
    join(game, 'messages/en.json'),
    JSON.stringify({ ...english, reachedIt: 'You reached the yellow square!' }, null, 2),
  )
  writeFileSync(
    join(game, 'messages/es.json'),
    JSON.stringify({ howToPlay: howToPlay.es, reachedIt: '¡Llegaste al cuadrado amarillo!' }, null, 2),
  )
  const win = JSON.parse(readFileSync(join(game, 'public/screens/win.json'), 'utf8')) as { title: string }
  writeFileSync(join(game, 'public/screens/win.json'), JSON.stringify({ ...win, title: 'reachedIt' }, null, 2))

  // The files edited by hand are not in the standard form. The check names them and the command that saves them that way.
  expect(() => run(game, 'npm', ['run', 'check'])).toThrow(
    /public\/automata\.json.*automata check --write.*public\/screens\/win\.json.*automata check --write/s,
  )
  expect(run(game, 'npm', ['run', 'check', '--', '--write'])).toContain(ready)

  // It checks, builds, and plays.
  expect(run(game, 'npm', ['run', 'check'])).toContain(ready)
  run(game, 'npm', ['run', 'build'])
  const pages = await servePages(join(game, 'dist'), '/my-game/')
  try {
    await page.goto(`http://127.0.0.1:${(pages.address() as AddressInfo).port}/my-game/`)
    await page.waitForFunction(() => (window as any)['__automata']?.ready === true)
    // A first visit that picks English reads the goal on the menu in English. Then, as a fresh browser, the newcomer
    // starts again.
    await answerFirstQuestions(page, 'English')
    await expect(page.locator('.automata-shell').getByText(howToPlay.en)).toBeVisible()
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => (window as any)['__automata']?.ready === true)
    // Before play: on a phone held upright, "Play upright anyway"; the language, where the newcomer picks Español;
    // then the flashing-lights warning. Then the menu, in Spanish, says the goal in their words: a new game.
    await answerFirstQuestions(page, 'Español')
    await expect(page.locator('.automata-shell').getByText(howToPlay.es)).toBeVisible()
    await page.getByRole('button', { name: 'Juego nuevo' }).click()
    await screenIs(page, 'play')
    expect(await reached(page)).toBe(0)

    // Holding the goal still leaves the square at its start. The arrow keys move it.
    const start = await thing(page, 'player')
    await page.mouse.move(...(await onScreen(page, 'coin')))
    await page.mouse.down()
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    expect(await thing(page, 'player')).toEqual(start)
    await page.mouse.up()
    await walkToGoal(page, 1)
    expect(await reached(page)).toBe(1)

    // Reaching it was a checkpoint, so the game saved itself. The pause button on the screen pauses; Save, then Save 1,
    // keeps the game as it paused. A reload, then Continue, brings back that newest save.
    await page.getByRole('button', { name: 'Pausa', exact: true }).click()
    await screenIs(page, 'pause')
    const saved = await page.evaluate(() => (window as any)['__automata'].hash() as string)
    const coinThen = await thing(page, 'coin')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await screenIs(page, 'save')
    await page.getByRole('button', { name: /^Partida 1/ }).click()
    await expect(page.getByRole('button', { name: /^Partida 1/ })).not.toContainText('Vacía')
    await page.reload()
    await page.waitForFunction(() => (window as any)['__automata']?.ready === true)
    await answerFirstQuestions(page)
    await page.getByRole('button', { name: 'Continuar' }).click()
    await screenIs(page, 'play')
    expect(await page.evaluate(() => (window as any)['__automata'].loaded as string)).toBe(saved)
    expect(await reached(page)).toBe(1)
    expect(await thing(page, 'coin')).toEqual(coinThen)

    // On to the second and third yellow squares, looked at twice a few seconds apart as it plays.
    await Promise.all([
      walkToGoal(page, 2),
      looksApart(page, `newcomer-${test.info().project.name}`, { first: 200, apart: 2000 }),
    ])
    expect(await reached(page)).toBe(2)
    await walkToGoal(page, 3)
    await page.waitForFunction(() => (window as any)['__automata'].state().outcome === 'win')
    // The win screen says the newcomer's own word, in Spanish, and the shell's own words are Spanish too.
    await expect(page.locator('.automata-shell h1')).toHaveText('¡Llegaste al cuadrado amarillo!')
    await expect(page.locator('.automata-shell button.primary')).toContainText('Jugar otra vez')

    // Play again, with keys alone: the arrow keys move the square.
    await page.getByRole('button', { name: 'Jugar otra vez' }).click()
    await screenIs(page, 'play')
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction(() => ((window as any)['__automata'].state().game.yard as Yard).player.x > 60)
    await page.keyboard.up('ArrowRight')
  } finally {
    pages.close()
  }

  // 4. One command puts it on a link: the calls it makes are a repo, Pages from a workflow, and a push.
  const bareRoot = join(work, 'bare')
  mkdirSync(bareRoot)
  const calls: string[] = []
  const github = await standInGithub(bareRoot, calls)
  const base = `http://127.0.0.1:${(github.address() as AddressInfo).port}`
  const gitConfig = join(work, 'gitconfig')
  writeFileSync(
    gitConfig,
    `[user]\n\tname = Newcomer\n\temail = newcomer@example.com\n[credential]\n\thelper = "!f() { echo username=newcomer; echo password=ghp_standin_token_for_tests_only_000000000; }; f"\n`,
  )
  try {
    // Not the blocking `run`: the stand-in GitHub answers from this same process.
    const out = await runWithinInBackground(game, 'npm', ['run', 'link'], {
      AUTOMATA_TEST_GITHUB: base,
      AUTOMATA_TEST_GIT: bareRoot,
      GIT_CONFIG_GLOBAL: gitConfig,
      GIT_CONFIG_NOSYSTEM: '1',
    })
    expect(out).toContain(`${base}/pages/newcomer/my-game/`)
    expect(out.indexOf('public')).toBeGreaterThan(-1)
  } finally {
    github.close()
  }
  expect(calls.map((c) => c.split(' ').slice(0, 2).join(' '))).toEqual([
    'GET /api/user',
    'GET /api/repos/newcomer/my-game',
    'POST /api/user/repos',
    'POST /api/repos/newcomer/my-game/pages',
  ])
  expect(calls.find((c) => c.includes('/pages'))).toContain('"build_type":"workflow"')
  expect(run(join(bareRoot, 'newcomer/my-game.git'), 'git', ['log', '--oneline', 'main']).trim()).not.toBe('')
})
