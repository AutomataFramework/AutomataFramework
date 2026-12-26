import { expect, test, afterEach } from 'bun:test'
import { readFileSync, writeFileSync, rmSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { EventEmitter } from 'node:events'
import { networkInterfaces } from 'node:os'
import { ToolListChangedNotificationSchema } from '@modelcontextprotocol/sdk/types.js'
import { asWritten, templateGame, client } from '../../lib/tools.ts'
import { preview } from '../../../src/dev/command.ts'
import { loadCommands } from '../../../src/index.ts'

const folders: string[] = []
function game() {
  const cwd = templateGame()
  folders.push(cwd)
  return cwd
}
afterEach(() => {
  for (const cwd of folders.splice(0)) rmSync(cwd, { recursive: true, force: true })
})
const setup = (cwd: string, text: string) => writeFileSync(join(cwd, 'automata.config.ts'), text)
const command = `import {z} from '${pathToFileURL(require.resolve('zod')).href}'
const command = {name:'paint',tool:'paint_tiles',summary:'Paint tiles',input:z.object({colour:z.string()}),
async run({colour},{say,environment}){say(colour+environment.finish);return {ok:true}}}`
test('A-31 MCP announces a changed list and the same command runs in both clients', async () => {
  const cwd = game()
  const connection = await client(cwd, { finish: '!' })
  try {
    const notice = Promise.withResolvers<void>()
    connection.setNotificationHandler(ToolListChangedNotificationSchema, () => notice.resolve())
    setup(cwd, command + "\nexport default {modules:[{name:'art',commands:[command]}]}")
    await notice.promise
    expect((await connection.listTools()).tools.map((tool) => tool.name)).toContain('paint_tiles')
    expect((await connection.callTool({ name: 'paint_tiles', arguments: { colour: 'blue' } })).content).toEqual([
      { type: 'text', text: 'blue!' },
    ])
    expect(await asWritten(cwd, ['paint', 'blue'], { finish: '!' })).toEqual({ code: 0, said: 'blue!' })
    const removed = Promise.withResolvers<void>()
    connection.setNotificationHandler(ToolListChangedNotificationSchema, () => removed.resolve())
    setup(cwd, 'export default {modules:[]}')
    await removed.promise
    expect((await connection.listTools()).tools.map((tool) => tool.name)).not.toContain('paint_tiles')
  } finally {
    await connection.close()
  }
})
test('A-31 rejects the automata_ prefix and identifies both owners of duplicate commands and steps', async () => {
  const cwd = game()
  setup(cwd, command + "\nexport default {modules:[{name:'art',commands:[{...command,tool:'automata_paint'}]}]}")
  await expect(loadCommands(cwd)).rejects.toThrow('automata_paint')
  setup(cwd, command + "\nexport default {modules:['art','ink'].map(name=>({name,commands:[command]}))}")
  await expect(loadCommands(cwd)).rejects.toThrow(/paint.*art.*ink/)
  setup(cwd, "export default {modules:['art','ink'].map(name=>({name,builds:[{name:'convert'}]}))}")
  await expect(loadCommands(cwd)).rejects.toThrow(/convert.*art.*ink/)
})
const compiler = `import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const step = (name,watch,output) => ({name,watch:[watch],outputs:[output],async run(changed,{folder,say}){
 say(name+' '+JSON.stringify(changed))
 writeFileSync(join(folder,output),readFileSync(join(folder,'source.json')))
 return {ok:true,files:[output]}
}})
export default {modules:[
 {name:'first',builds:[step('copy','public','public/automata.json'),step('index','public/automata.json','index.json')]},
 {name:'second',builds:[step('finish','index.json','done.json')]}
]}`
function compiled() {
  const cwd = game()
  renameSync(join(cwd, 'public/automata.json'), join(cwd, 'source.json'))
  setup(cwd, compiler)
  return cwd
}
test('A-31 check builds before reading the project, in module and step order with equal bytes', async () => {
  const cwd = compiled()
  const first = await asWritten(cwd, ['check'])
  expect(first.code, first.said).toBe(0)
  expect(first.said.split('\n').slice(0, 3)).toEqual(['copy []', 'index []', 'finish []'])
  const output = join(cwd, 'done.json')
  const bytes = readFileSync(output)
  rmSync(output)
  expect(await asWritten(cwd, ['check'])).toEqual(first)
  expect(readFileSync(output)).toEqual(bytes)
})
test('A-31 dev builds at startup and sends output changes only to other watching steps', async () => {
  const cwd = compiled()
  const lines: string[] = []
  const watcher = new EventEmitter()
  const reload = Promise.withResolvers<void>()
  const running = await preview(
    { qr: false },
    { cwd, env: {}, say: (line) => lines.push(line) },
    {
      interfaces: networkInterfaces,
      terminal: process.stdin,
      find: () => '',
      tunnel: async () => ({ origin: '', stop() {} }),
      vite: async () => ({
        loadConfigFromFile: async () => null,
        createServer: async () => ({
          watcher,
          config: { server: { open: false } },
          openBrowser() {},
          async listen() {},
          async close() {},
          ws: {
            send() {
              if (lines.includes('index ["public/automata.json"]')) reload.resolve()
            },
          },
        }),
      }),
    },
  )
  try {
    expect(lines.slice(0, 3)).toEqual(['copy []', 'index []', 'finish []'])
    lines.length = 0
    watcher.emit('all', 'change', cwd)
    watcher.emit('all', 'change', join(cwd, '..'))
    watcher.emit('all', 'change', join(cwd, 'public/art.txt'))
    watcher.emit('all', 'change', join(cwd, 'public/automata.json'))
    await reload.promise
    expect(lines).toEqual(['copy ["public/art.txt"]', 'index ["public/automata.json"]'])
  } finally {
    await running.close()
  }
})
test('A-31 checks name a cycle before startup and reject files outside outputs', async () => {
  const cwd = game()
  setup(cwd, compiler.replace("'index.json','done.json'", "'index.json','public/art'"))
  await expect(loadCommands(cwd)).rejects.toThrow('copy -> index -> finish -> copy')
  setup(
    cwd,
    "export default {modules:[{name:'art',builds:[{name:'paint',watch:[],outputs:['out'],async run(){return {ok:true,files:['out/../other.png']}}}]}]}",
  )
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toMatch(/paint.*other.png/)
})

test('A-31 ToolModule.kinds supplies the schema and path for create', async () => {
  const cwd = game()
  setup(
    cwd,
    `import { z } from '${pathToFileURL(require.resolve('zod')).href}'
const badge = {name:'badge',format:1,path:'badges/{id}.json',schema:z.looseObject({points:z.int().positive()})}
export default {modules:[{name:'awards',kinds:[badge]}]}`,
  )
  const args = ['create', 'badge', 'gold', '--values']
  expect((await asWritten(cwd, [...args, '{"points":0}'])).code).toBe(1)
  const result = await asWritten(cwd, [...args, '{"points":5}'])
  expect(result.code, result.said).toBe(0)
  expect(JSON.parse(readFileSync(join(cwd, 'public/badges/gold.json'), 'utf8'))).toMatchObject({
    kind: 'badge',
    id: 'gold',
    points: 5,
  })
})

test('A-31 ToolModule.checks reports a finding from the project view', async () => {
  const cwd = game()
  setup(
    cwd,
    `function check(project) {
    const file = project.find('scene2D', 'yard')
    return file ? [{file,path:['id'],message:'The yard needs a gate.',fix:'Add a gate.'}] : []
  }
  export default {modules:[{name:'garden',checks:[check]}]}`,
  )
  const result = await asWritten(cwd, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toMatch(/public\/content\/yard.json.*The yard needs a gate.*Add a gate/)
})
