import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Manifest, type Problem, parseJson } from '@automataframework/core'

const page = 'index.html'
const web = 'public/manifest.webmanifest'
const tags = {
  link: '<link rel="manifest" href="./manifest.webmanifest">',
  meta: '<meta name="apple-mobile-web-app-capable" content="yes">',
}
const unused = 'No Home Screen settings in automata.json.'

/** Read the two tags in the page head, keeping line numbers even for comments and tags spanning lines. */
function pageProblems(html: string, enabled: boolean): Problem[] {
  const problems: Problem[] = []
  const missing = new Map(Object.entries(tags))
  const lineAt = (offset: number) => html.slice(0, offset).split('\n').length
  let insertion = 1
  // Skip comments and raw text so sample markup cannot stand in for a real tag.
  const markup =
    /<!--[\s\S]*?-->|<(script|style|title|template)\b[\s\S]*?<\/\1\s*>|<(\/head|body|link|meta)\b(?:[^"'>]|"[^"]*"|'[^']*')*>/gi
  for (const match of html.matchAll(markup)) {
    const kind = match[2]?.toLowerCase()
    if (!kind) continue
    if (kind === '/head' || kind === 'body') {
      insertion = lineAt(match.index)
      break
    }
    const attributes = new Map<string, string>()
    for (const [, name, double, single, bare] of match[0].matchAll(
      /\s([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g,
    ))
      if (name) attributes.set(name.toLowerCase(), double ?? single ?? bare ?? '')
    const link = kind === 'link' && attributes.get('rel')?.toLowerCase().split(/\s+/).includes('manifest')
    const meta = kind === 'meta' && attributes.get('name')?.toLowerCase() === 'apple-mobile-web-app-capable'
    if (!link && !meta) continue
    const line = lineAt(match.index)
    const tag = link ? 'link' : 'meta'
    missing.delete(tag)
    const valid = link
      ? /^(?:\.?\/)?manifest\.webmanifest$/.test(attributes.get('href') ?? '')
      : attributes.get('content')?.toLowerCase() === 'yes'
    if (!enabled) problems.push({ file: page, line, message: unused, fix: `Remove ${match[0]}` })
    else if (!valid)
      problems.push({ file: page, line, message: 'The Home Screen tag is incorrect.', fix: `Use ${tags[tag]}` })
  }
  if (enabled && missing.size)
    problems.push({
      file: page,
      line: insertion,
      message: 'The page needs Home Screen tags.',
      fix: `Add inside <head>:\n${[...missing.values()].join('\n')}`,
    })
  return problems
}

/** Use the fields actually written in the checked file, before loading supplied the defaults. */
export function homeScreenProblems(cwd: string, text: string): Problem[] {
  const source = parseJson(text)
  if (!source.ok) return []
  const game = source.value as Manifest
  const enabled = game.orientations !== undefined || game.fullscreen !== undefined
  const index = join(cwd, page)
  const hasPage = existsSync(index)
  const problems = hasPage ? pageProblems(readFileSync(index, 'utf8'), enabled) : []
  if (enabled && !hasPage)
    problems.push({
      file: page,
      line: 1,
      message: 'The game page is missing.',
      fix: 'Create index.html with the Home Screen tags inside <head>.',
    })
  const path = join(cwd, web)
  if (!enabled) {
    if (existsSync(path)) problems.push({ file: web, line: 1, message: unused, fix: `Remove ${web}.` })
    return problems
  }
  const orientation = game.orientations === 'portrait' || game.orientations === 'landscape' ? game.orientations : 'any'
  const expected = { display: 'fullscreen', orientation }
  const parsed = existsSync(path) ? parseJson(readFileSync(path, 'utf8')) : undefined
  if (!parsed?.ok || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    problems.push({
      file: web,
      line: parsed && !parsed.ok ? parsed.line : 1,
      message: parsed ? 'The Home Screen manifest needs a JSON object.' : 'The Home Screen manifest is missing.',
      fix: `Write ${JSON.stringify(expected, null, 2)}`,
    })
    return problems
  }
  for (const [key, value] of Object.entries(expected))
    if (!Object.hasOwn(parsed.value, key) || (parsed.value as Record<string, unknown>)[key] !== value)
      problems.push({
        file: web,
        line: parsed.lineOf([key]),
        message: `The Home Screen "${key}" does not match the game.`,
        fix: `Set "${key}": "${value}".`,
      })
  return problems
}
