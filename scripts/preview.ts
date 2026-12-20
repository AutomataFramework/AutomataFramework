// The playable preview for every pull request (`.github/workflows/preview.yml`). The workflow builds the shell's test
// game from the pull request's code, uploads it to the `automata-framework-preview` Worker (`preview/wrangler.jsonc`)
// under the alias `pr-<number>`, and keeps one comment on the pull request with the link. The link stays the same on
// every push and always plays the newest one. A merge to `main` deploys the Worker itself, so its own link plays `main`.
//
//   node scripts/preview.ts build <folder>   builds the test game into <folder>, and the starter's game into <folder>/starter
//   node scripts/preview.ts link <log>       prints the link from wrangler's upload output, or fails
//   node scripts/preview.ts comment          writes or updates the comment (GH_TOKEN, GITHUB_REPOSITORY, PR, SHA, LINK)
//   node scripts/preview.ts body             puts the link atop the pull request's text (GH_TOKEN, GITHUB_REPOSITORY, PR, LINK)
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** The first line of the comment this job keeps, so the next push finds it. */
export const marker = '<!-- automata-preview -->'

const bot = 'github-actions[bot]'

/** The link from `wrangler versions upload` output: the pull request's alias link, else the one-version link. */
export function previewLink(log: string): string | null {
  const find = (label: string) => new RegExp(`^${label}:\\s*(https://\\S+)\\s*$`, 'm').exec(log)?.[1] ?? null
  return find('Version Preview Alias URL') ?? find('Version Preview URL')
}

/** The big link, the same words in the comment and at the top of the pull request. */
export function headline(link: string): string {
  return `**[Play the test game for this pull request](${link})**`
}

/** Ends the line this job keeps at the top of the pull request's text. At the end, so the link still shows. */
export const bodyMarker = '<!-- automata-preview-link -->'

/**
 * The pull request's text with the link on its first line, below the two attribution lines a session puts first.
 * Gives null when nothing needs to change: the line is already there, or a person already put the link in the text.
 */
export function bodyWithLink(body: string | null | undefined, link: string): string | null {
  const text = body ?? ''
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text === '' ? [] : text.split(/\r?\n/)
  const ours = `${headline(link)} ${bodyMarker}`
  // Only a line that ends with the marker is ours: text that only mentions the marker is a person's.
  const at = lines.findIndex((line) => line.trimEnd().endsWith(bodyMarker))
  if (at >= 0) {
    if (lines[at] === ours) return null
    lines[at] = ours
    return lines.join(eol)
  }
  if (text.includes(link)) return null
  let top = 0
  if (lines[0]?.startsWith('<!-- claude-projects-attribution')) top = lines[1]?.startsWith('_Requested by') ? 2 : 1
  const head = lines.slice(0, top)
  const rest = lines.slice(top)
  while (rest[0]?.trim() === '') rest.shift()
  return [...head, ...(head.length ? [''] : []), ours, ...(rest.length ? ['', ...rest] : [])].join(eol)
}

export function commentBody(link: string, sha: string): string {
  const base = link.replace(/\/$/, '')
  return [
    marker,
    headline(link),
    '',
    `[Play the 2D game the starter makes](${base}/starter/)`,
    '',
    `[Watch the baked figure](${base}/3d-figure/?surface=splat) · [Compare the mesh](${base}/3d-figure/?surface=mesh)`,
    '',
    `[Explore retro lighting](${base}/beautify/)`,
    `[Explore the 3D blockout](${base}/3d/)`,
    '',
    `[Play the 3D sample game](${base}/sample-3d/)`,
    '',
    `[Play the 3D game the starter makes](${base}/starter-3d/)`,
    '',
    `[See the pose solver](${base}/pose/)`,
    `[Watch the falling boxes](${base}/physics/)`,
    '',
    `[Play the camera yard](${base}/camera/)`,
    `[Play the orbit room](${base}/orbit/)`,
    `[Play the capsule course](${base}/capsule/)`,
    '',
    `[Walk the harbour](${base}/world/)`,
    '',
    `Built from \`${sha.slice(0, 7)}\`. The link stays the same and plays the newest push.`,
  ].join('\n')
}

interface Comment {
  id: number
  body?: string | null
  user?: { login: string } | null
}

/** The comment this job wrote before, if any: only the bot's, so a person quoting the marker is left alone. */
export function ourComment(comments: Comment[]): number | null {
  return comments.find((c) => c.user?.login === bot && c.body?.startsWith(marker))?.id ?? null
}

async function github(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`https://api.github.com/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${process.env.GH_TOKEN}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
    },
  })
  if (!response.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path}: ${response.status}`)
  return response.json()
}

async function comment(): Promise<void> {
  const { GITHUB_REPOSITORY: repo, PR: pr, SHA: sha, LINK: link } = process.env
  if (!repo || !pr || !sha || !link) throw new Error('comment needs GITHUB_REPOSITORY, PR, SHA and LINK')
  const body = JSON.stringify({ body: commentBody(link, sha) })
  const comments: Comment[] = []
  for (let page = 1; ; page += 1) {
    // oxlint-disable-next-line no-await-in-loop -- pages come one after another
    const batch = (await github(`repos/${repo}/issues/${pr}/comments?per_page=100&page=${page}`)) as Comment[]
    comments.push(...batch)
    if (batch.length < 100) break
  }
  const id = ourComment(comments)
  if (id === null) await github(`repos/${repo}/issues/${pr}/comments`, { method: 'POST', body })
  else await github(`repos/${repo}/issues/comments/${id}`, { method: 'PATCH', body })
  console.log(`${id === null ? 'Added' : 'Updated'} the preview comment: ${link}`)
}

async function putLinkInBody(): Promise<void> {
  const { GITHUB_REPOSITORY: repo, PR: pr, LINK: link } = process.env
  if (!repo || !pr || !link) throw new Error('body needs GITHUB_REPOSITORY, PR and LINK')
  const pull = (await github(`repos/${repo}/pulls/${pr}`)) as { body?: string | null }
  const next = bodyWithLink(pull.body, link)
  if (next === null) {
    console.log(`The pull request's text already has the link: ${link}`)
    return
  }
  await github(`repos/${repo}/pulls/${pr}`, { method: 'PATCH', body: JSON.stringify({ body: next }) })
  console.log(`Put the link at the top of the pull request: ${link}`)
}

/**
 * Builds the game `create-automata` makes (the selected template, named "My game") into `to`, so the preview can play the
 * starter as a newcomer gets it. The copy sits under `node_modules` so its imports reach the packages' own source.
 */
export async function buildStarter(to: string, template: 'template' | 'template-3d' = 'template'): Promise<void> {
  const { buildGame } = await import('../packages/shell/tests/lib/test-game.ts')
  const root = join(import.meta.dirname, '..', 'node_modules', '.cache', 'automata-preview')
  mkdirSync(root, { recursive: true })
  const { create } = await import('../packages/create-automata/src/index.ts')
  const folder = mkdtempSync(join(root, 'starter-'))
  const game = join(folder, 'my-game')
  try {
    const starter = join(import.meta.dirname, '..', 'packages', 'create-automata')
    const { version } = JSON.parse(readFileSync(join(starter, 'package.json'), 'utf8'))
    create(game, join(starter, template), version)
    await buildGame(game, resolve(to))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

export async function buildPose(to: string) {
  const { bundle } = await import('../tests/lib/bundle.ts')
  const { files } = await import('../packages/3d/tests/fixtures/pose/files.ts')
  const fixture = join(import.meta.dirname, '../packages/3d/tests/fixtures/pose')
  await bundle(join(fixture, 'browser.ts'), to)
  cpSync(join(fixture, 'index.html'), join(to, 'index.html'))
  for (const [name, data] of files()) writeFileSync(join(to, name), data)
}

export async function buildPhysics(to: string, course: 'falling-boxes' | 'capsule-course' = 'falling-boxes') {
  const { bundle } = await import('../tests/lib/bundle.ts')
  const fixture = join(import.meta.dirname, '../packages/physics/tests/fixtures', course)
  await bundle(join(fixture, 'browser.ts'), to)
  cpSync(join(fixture, 'index.html'), join(to, 'index.html'))
}

export async function buildWorld(to: string) {
  const { bundle } = await import('../tests/lib/bundle.ts')
  const { compileSvelte } = await import('../packages/shell/tests/lib/compile-svelte.ts')
  const { tree } = await import('../packages/worlds/tests/fixtures/harbour/tree.ts')
  const fixture = join(import.meta.dirname, '../packages/worlds/tests/fixtures/harbour')
  await bundle(join(fixture, 'browser.ts'), to, [compileSvelte])
  writeFileSync(join(to, 'tree.glb'), tree())
  cpSync(join(fixture, 'index.html'), join(to, 'index.html'))
}

export async function buildFigure(to: string) {
  const { bundle } = await import('../tests/lib/bundle.ts')
  const source = join(import.meta.dirname, '../packages/3d/tests/features/figures')
  await bundle(join(source, 'baked.ts'), to)
  execFileSync('node', [join(source, 'make-baked.ts'), to])
  writeFileSync(
    join(to, 'index.html'),
    `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bendy waving</title>
<style>body { margin: 0; height: 100dvh; overflow: hidden; background: #233248 }</style>
<script type="module" src="./main.js"></script>`,
  )
}

export async function build3D(to: string) {
  await buildFigure(join(to, '3d-figure'))
  const { bundle } = await import('../tests/lib/bundle.ts')
  const { roomFiles } = await import('../packages/3d/tests/fixtures/beautify/files.ts')
  const rooms = join(import.meta.dirname, '../packages/3d/tests/fixtures/beautify')
  const destination = join(to, 'beautify')
  await bundle(join(rooms, 'browser.ts'), destination)
  cpSync(join(rooms, 'index.html'), join(destination, 'index.html'))
  for (const [name, data] of roomFiles()) writeFileSync(join(destination, name), data)
  const yard = join(import.meta.dirname, '../packages/3d/tests/fixtures/camera-yard')
  await bundle(join(yard, 'browser.ts'), join(to, 'camera'))
  cpSync(join(yard, 'index.html'), join(to, 'camera/index.html'))
  const orbit = join(import.meta.dirname, '../packages/3d/tests/fixtures/orbit-room')
  await bundle(join(orbit, 'browser.ts'), join(to, 'orbit'))
  cpSync(join(orbit, 'index.html'), join(to, 'orbit/index.html'))
  const blockout = join(to, '3d')
  await bundle(join(import.meta.dirname, '../packages/3d/tests/fixtures/blockout/browser.ts'), blockout)
  writeFileSync(
    join(blockout, 'index.html'),
    `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>3D blockout</title>
<style>body { margin: 0; height: 100dvh; overflow: hidden }</style>
<script type="module">
  import './main.js'
  const stage = await window.blockout.start()
  stage.fit(innerWidth, innerHeight)
</script>
`,
  )
  await buildSample(to)
  await buildStarter(join(to, 'starter-3d'), 'template-3d')
}

export async function buildSample(to: string) {
  const { buildGame, oneAtATime } = await import('../packages/shell/tests/lib/test-game.ts')
  const { makeAssets } = await import('../packages/sample-3d/make-assets.ts')
  const root = join(import.meta.dirname, '../packages/sample-3d')
  await oneAtATime(join(root, 'node_modules/.automata-build-lock'), async () => {
    makeAssets()
    await buildGame(root, resolve(to, 'sample-3d'), join(root, 'vite.config.ts'))
  })
}

async function build(to: string): Promise<void> {
  const { buildTestGame, setRoundSeconds } = await import('../packages/shell/tests/lib/test-game.ts')
  const built = await buildTestGame()
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  cpSync(built, to, { recursive: true })
  const { addPack } = await import('../packages/shell/tests/lib/pack.ts')
  const { plusGame } = await import('../packages/shell/tests/lib/difficulty.ts')
  const levels = join(to, 'levels')
  cpSync(built, levels, { recursive: true })
  writeFileSync(join(levels, 'config/page.json'), JSON.stringify({ format: 1, id: 'page', kind: 'page' }))
  const manifest = join(levels, 'automata.json')
  const data = JSON.parse(readFileSync(manifest, 'utf8'))
  data.content.push({ id: 'page', kind: 'page', path: 'config/page.json' })
  writeFileSync(manifest, JSON.stringify(data))
  plusGame(levels)
  setRoundSeconds(levels)
  const pack = join(to, 'items')
  cpSync(built, pack, { recursive: true })
  addPack(pack)
  setRoundSeconds(pack)
  const { addMarket } = await import('../packages/shell/tests/lib/market.ts')
  const market = join(to, 'market')
  cpSync(built, market, { recursive: true })
  addMarket(market)
  setRoundSeconds(market)
  const { addMap } = await import('../packages/shell/tests/lib/map.ts')
  const town = join(to, 'map')
  cpSync(built, town, { recursive: true })
  addMap(town)
  setRoundSeconds(town)
  await buildStarter(join(to, 'starter'))
  await buildPose(join(to, 'pose'))
  await buildPhysics(join(to, 'physics'))
  await buildPhysics(join(to, 'capsule'), 'capsule-course')
  await buildWorld(join(to, 'world'))
  await build3D(to)
  console.log(`Built the test game into ${to}, and the starter's game into ${to}/starter`)
}

if (import.meta.main) {
  const [command, arg] = process.argv.slice(2)
  if (command === 'build' && arg) await build(arg)
  else if (command === 'link' && arg) {
    const link = previewLink(readFileSync(arg, 'utf8'))
    if (!link) throw new Error('wrangler printed no preview link')
    console.log(link)
  } else if (command === 'comment') await comment()
  else if (command === 'body') await putLinkInBody()
  else throw new Error('use: build <folder> | link <log> | comment | body')
}
