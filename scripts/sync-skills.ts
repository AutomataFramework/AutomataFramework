import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { places } from '../packages/tools/src/check-words/packages/skills.ts'
import { agentIndex } from './agent-index.ts'

export const destinations = [
  'packages/tools/skills',
  ...['template', 'template-3d'].flatMap((base) => places.map((place) => `packages/create-automata/${base}/${place}`)),
]
export const marker = '<!-- Generated from skills/ by scripts/sync-skills.ts. -->'
const read = (file: string) => readFileSync(file, 'utf8')
const pages = (section: string) =>
  readdirSync('docs/' + section)
    .filter((name) => name.endsWith('.md'))
    .toSorted()
    .map((name) => section + '/' + name)

export function outputs() {
  const files = new Map<string, string>()
  const index = agentIndex()
  files.set('site/.well-known/agent-skills/index.json', JSON.stringify(index, null, 2) + '\n')
  const guides = ['cheatsheet.md', ...pages('guides')]
  const links = ['# AutomataFramework', '', '## Documentation', '']
  for (const path of [...guides, ...pages('api')]) {
    const text = read('docs/' + path)
    files.set('packages/tools/docs/' + path, text)
    links.push(`- [${text.split('\n')[0]!.replace(/^# /, '')}](docs/${path})`)
  }
  links.push('', '## Skills', '')
  for (const { name, url, description } of index.skills) {
    const text = read(url.slice(1)).replace('\n---\n', '\n---\n' + marker + '\n')
    for (const destination of destinations) files.set(`${destination}/${name}/SKILL.md`, text)
    links.push(`- [${name}](${url.slice(1)}): ${description}`)
  }
  files.set('llms.txt', links.join('\n') + '\n')
  files.set('llms-full.txt', guides.map((path) => read('docs/' + path).trimEnd()).join('\n\n') + '\n')
  return files
}

if (import.meta.main) {
  const files = outputs()
  for (const folder of [...destinations, 'packages/tools/docs']) rmSync(folder, { recursive: true, force: true })
  for (const [file, text] of files) {
    mkdirSync(dirname(join(process.cwd(), file)), { recursive: true })
    writeFileSync(file, text)
  }
}
