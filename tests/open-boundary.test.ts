import { execFileSync } from 'node:child_process'
import { test, expect } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { isBuiltin } from 'node:module'
import { posix } from 'node:path'
import { references } from '../scripts/module-paths.ts'

const read = (file: string) => readFileSync(file, 'utf8')
const packages = new Map<string, string[]>()
const exportedFiles = new Set<string>()
const privateNames = new Set<string>()
const external = new Set(Object.keys(JSON.parse(read('package.json')).devDependencies))
const runtime = new Set<string>()
for (const folder of readdirSync('packages')) {
  const manifest = JSON.parse(read('packages/' + folder + '/package.json'))
  for (const name of Object.keys({
    ...manifest.dependencies,
    ...manifest.peerDependencies,
    ...manifest.optionalDependencies,
  })) {
    external.add(name)
    if (!manifest.private && !name.startsWith('@automataframework/')) runtime.add(name)
  }
  for (const name of Object.keys(manifest.devDependencies ?? {})) external.add(name)
  if (manifest.private) privateNames.add(manifest.name)
  else {
    packages.set(manifest.name, Object.keys(manifest.exports ?? {}))
    for (const target of Object.values(manifest.exports ?? {})) {
      const files = typeof target === 'string' ? [target] : Object.values(target as Record<string, string>)
      for (const file of files) exportedFiles.add(posix.join('packages', folder, file))
    }
  }
}

// These are the only network adapters. Local file readers below have narrower exceptions.
const adapters: Record<string, string> = {
  'rooms/src/index.ts': 'Host the multiplayer room transport.',
  'tools/src/asset-acquire/outside.ts': 'Send asset adapter requests and download selected files.',
  'tools/src/dev/socket.ts': 'Connect the local development client.',
  'tools/src/dev/network.ts': 'Choose a local port and start the optional tunnel.',
  'tools/src/dev/session.ts': 'Type the development request and socket.',
  'tools/src/dev/relay.ts': 'Type the local relay request.',
  'tools/src/export/link.ts': 'Upload and verify a game when the author requests a link.',
  'art/src/make/fal.ts': 'Generate and retrieve a picture on explicit request.',
  'tools/src/game-browser/open.ts': 'Serve a built game on loopback for a local shot.',
  'shell/src/live/device/page.ts': 'Reconnect the preview to its same-origin development server.',
  'art/src/bin.ts': 'Provide the requested picture command with its HTTP client.',
  'shell/src/live/plugin.ts': 'Locate content through the development server.',
  'shell/src/live/device/reports.ts': 'Type incoming local device reports.',
  'world-builder/src/inspection/serve.ts': 'Serve the local inspection page.',
  'world-builder/src/inspection/measure.ts': 'Post a measurement back to that page’s server.',
}
const gameReads: Record<string, RegExp> = {
  'core/src/remote/preset.ts': /page\.fetch\('\.\/' \+ path, \{ redirect: 'error', mode: 'same-origin' \}\)/g,
  'sample-3d/src/features/view/read.ts': /fetch\(path\)/g,
  'shell/src/index.ts': /fetch\(path\)/g,
  'shell/src/files/page.ts': /fetch\(path\)/g,
  'shell/src/stage/prepare.ts': /fetch\('automata\.json', \{ cache: 'no-store' \}\)/g,
}

function publicEntry(name: string) {
  const root = name
    .split('/')
    .slice(0, name.startsWith('@') ? 2 : 1)
    .join('/')
  if (privateNames.has(root)) return false
  if (!name.startsWith('@automataframework/') && root !== 'create-automata')
    return isBuiltin(name) || external.has(root)
  const subpath = '.' + name.slice(root.length)
  if (
    /\\|%2f|%5c/i.test(subpath) ||
    subpath
      .replace(/%2e/gi, '.')
      .split('/')
      .slice(1)
      .some((part) => !part || part === '..' || part === '.')
  )
    return false
  return (
    packages.get(root)?.some((entry) => {
      const star = entry.indexOf('*')
      if (star === -1) return entry === subpath
      return (
        subpath.length >= entry.length &&
        subpath.startsWith(entry.slice(0, star)) &&
        subpath.endsWith(entry.slice(star + 1))
      )
    }) ?? false
  )
}

function exampleFile(target: string) {
  // The lit 2D example shares the bounce fixture with the 3D examples.
  if (target === 'packages/3d/examples/bounce.ts') return true
  if (target.includes('/src/')) return false
  for (const file of exportedFiles) {
    if (posix.matchesGlob(target, file)) return true
  }
  return false
}

const restricted =
  /(?:analytics|payment|sign-in|error-reporting|stripe|paypal|braintree|paddle|revenuecat|adyen|checkout-sdk|amplitude|mixpanel|posthog|segment|hotjar|plausible|telemetry|auth0|firebase|supabase|clerk|next-auth|passport|okta|oauth|openid|google-signin|msal|cognito|sentry|rollbar|bugsnag|datadog|newrelic|logrocket|raygun|airbrake|honeybadger)/i
const network =
  /^(?:(?:node:)?(?:https?|http2|net|tls|dgram|dns)|undici|axios|node-fetch|ws|socket\.io-client|got|superagent)(?:\/|$)/
function violations(file: string, text: string) {
  const path = file.replace(/^packages\//, '')
  const problems: string[] = []
  const imports = references(file, text).map(({ value }) => value)
  for (const match of text.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]/g)) imports.push(match[1]!)
  for (const name of imports) {
    if (name.startsWith('.')) {
      const target = posix.join(posix.dirname(file), name.replaceAll('\\', '/'))
      if (file.startsWith('examples/') && target.startsWith('packages/') && !exampleFile(target)) problems.push(name)
      if (
        file.startsWith('packages/') &&
        /\/(src|template|template-3d)\//.test(file) &&
        !target.startsWith('packages/' + path.split('/')[0] + '/')
      )
        problems.push(name)
      continue
    }
    if (
      /^(?:https?:)?\/\//.test(name) ||
      !publicEntry(name) ||
      restricted.test(name) ||
      (!adapters[path] && network.test(name))
    )
      problems.push(name)
  }
  const local = gameReads[path]
  const source = local ? text.replace(local, '') : text
  if (
    !adapters[path] &&
    /\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|EventSource|WebTransport|RTCPeerConnection|importScripts)\b\s*(?:(?:\?\.)?\s*\(|[,}])/.test(
      source,
    )
  )
    problems.push('network')
  return problems
}

test('packages use public entries and only documented network adapters', () => {
  const failures: string[] = []
  const files = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', 'packages', 'examples'],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
  ).split('\0')
  for (const file of files) {
    if (!/\.(?:[cm]?[jt]s|svelte|css)$/.test(file)) continue
    if (/\/(?:node_modules|dist|compiled|tests|test-results|playwright-report)\//.test(file)) continue
    for (const problem of violations(file, read(file))) failures.push(file + ' ' + problem)
  }
  expect(failures).toEqual([])
}, 30000)

test('palette exports require a JSON suffix and a path inside the package', () => {
  const palettes = '@automataframework/core/presets/palettes/'
  expect(publicEntry(palettes + 'automata56.json')).toBe(true)
  expect(publicEntry(palettes + 'automata56.js')).toBe(false)
  expect(publicEntry(palettes + '../private.json')).toBe(false)
  expect(publicEntry(palettes + '..\\private.json')).toBe(false)
  expect(publicEntry(palettes + '%2e%2e/private.json')).toBe(false)
})

test('planted private imports and network calls fail the open boundary', () => {
  const path = 'packages/core/src/new.ts'
  expect(violations(path, "import { track } from '@segment/analytics-next'")).toEqual(['@segment/analytics-next'])
  for (const name of [
    'stripe',
    '@sentry/browser',
    '@auth0/auth0-spa-js',
    'node:https',
    '@automataframework/core/src/index',
    ...privateNames,
    '@automataframework/secret',
    '@unpublished/studio',
    '@automataframework/shell/fonts/../src',
  ]) {
    expect(violations(path, "import('" + name + "')")).toContain(name)
  }
  const example = 'examples/yard/src/main.ts'
  for (const target of ['core/src/index.ts', 'core/dist/private.js', 'shell/internal.json']) {
    const name = '../../../packages/' + target
    expect(violations(example, "import '" + name + "'")).toEqual([name])
  }
  expect(violations(example, "import '../../../packages/3d/examples/bounce.ts'")).toEqual([])
  expect(violations(example, "import '../../../packages/shell/fonts/OFL.txt'")).toEqual([])
  expect(violations(example, "import '../../../packages/core/dist/index.js'")).toEqual([])
  for (const call of ['fetch(url)', 'new WebSocket(url)', 'new XMLHttpRequest()', 'navigator.sendBeacon(url)']) {
    expect(violations(path, call)).toContain('network')
  }
})

test('code packages are MIT and the shell ships its OFL 1.1 notice', () => {
  for (const file of execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'package.json', '**/package.json'],
    { encoding: 'utf8' },
  )
    .trim()
    .split(/\r?\n/)) {
    const manifest = JSON.parse(read(file))
    if (!manifest.private || manifest.license !== undefined) expect(manifest.license, file).toBe('MIT')
  }
  expect(read('packages/shell/fonts/OFL.txt')).toContain('SIL Open Font License, Version 1.1')
})

test('third-party notices cover every direct runtime dependency and peer', () => {
  const notices = read('THIRD_PARTY_NOTICES.md')
  const listed = Array.from(notices.matchAll(/^\| \[`([^`]+)`\]/gm), (match) => match[1]!)
  expect(listed.toSorted()).toEqual([...runtime].toSorted())
})
