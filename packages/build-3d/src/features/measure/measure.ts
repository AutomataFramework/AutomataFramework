import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, realpathSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join, sep } from 'node:path'
import { z } from 'zod'
import type { Result } from '@automataframework/core'
import type { Page } from '../inspect/capture.ts'
import { serve } from '../inspect/serve.ts'

const deviceName = z.string().regex(/^[\w-]{1,64}$/)
const input = z.object({
  route: z
    .string()
    .regex(/^\/(?:[\w-]+\/)*$/)
    .default('/')
    .describe('Built route, such as /modern/.'),
  local: z.boolean().optional().describe('Launch a local browser instead of connecting a phone.'),
  heat: z.boolean().optional().describe('Repeat the path for ten minutes.'),
  tier: z.enum(['low', 'medium', 'high']).default('low'),
  device: deviceName.optional().describe('Device name for the report.'),
  duration: z.coerce.number().positive().max(60).default(60).describe('Seconds per path, shortened for tests.'),
})
type Settings = z.infer<typeof input>
const frame = z.tuple([z.number().positive(), z.number().positive(), z.number().nonnegative().nullable()])
const report = z.object({
  frames: z.array(frame).nonempty(),
  gpuBytes: z.number().nonnegative().optional(),
  memory: z.number().nonnegative().nullable(),
  reloaded: z.boolean(),
})
function percentile(times: number[], fraction = 0.95) {
  return times.toSorted((a, b) => a - b)[Math.ceil(times.length * fraction) - 1]!
}
export function summary(data: z.infer<typeof report>, duration: number, heat: boolean) {
  const times = data.frames.map(([time]) => time)
  const p95 = percentile(times),
    p99 = percentile(times, 0.99)
  const over33_4ms = times.filter((time) => time > 33.4).length
  const meanResolutionScale = data.frames.reduce((mean, [, scale], i) => mean + (scale - mean) / (i + 1), 0)
  const minute = duration * 1000
  let elapsed = 0
  const first = [],
    last = []
  for (const time of times) {
    if (elapsed < minute) first.push(time)
    if (elapsed >= 9 * minute) last.push(time)
    elapsed += time
  }
  const minute1 = percentile(first),
    minute10 = last.length ? percentile(last) : null
  const drift = minute10 === null ? null : Math.abs(minute10 - minute1) / minute1
  const passed =
    elapsed >= minute * (heat ? 10 : 1) &&
    p95 <= 16.7 &&
    p99 <= 20 &&
    !over33_4ms &&
    meanResolutionScale >= 0.85 &&
    (!heat || (drift !== null && drift <= 0.1)) &&
    !data.reloaded
  return { p95, p99, over33_4ms, meanResolutionScale, minute1, minute10, drift, passed }
}

function driver({ duration, heat, tier }: Settings, endpoint: string) {
  return `<script type="module">
const frames=[], minute=${duration * 1000}, tier='${tier}', url='${endpoint}'
const post=data=>fetch(url,{method:'POST',body:JSON.stringify(data)})
const reloaded=!!sessionStorage[url]
sessionStorage[url]='started'
let start,previous
function tick(now){
  const game=globalThis.__automata, view=globalThis.__automata3D
  if(!view?.path||!game)return requestAnimationFrame(tick)
  const {stage,path,look}=view
  if(game.waiting)stage.canvas.ownerDocument.querySelector('.automata-press-to-start')?.click()
  if(!game.started)return requestAnimationFrame(tick)
  if(game.screen()==='menu')game.send('new-game')
  if(game.screen()!=='play')return requestAnimationFrame(tick)
  if(start===undefined){
    path.quality=['low','medium','high'].indexOf(tier)+1
    stage.quality(path.quality)
    start=now+5000
  }
  if(view.tier()!==tier)return post({error:'tier'})
  path.phase=Math.max(0,now-start)%minute/minute
  if(now>=start){
    if(previous!==undefined&&now>previous)frames.push([now-previous,look.targets().width/stage.canvas.width,path.ms??null])
    previous=now
    if(!frames.length)start=now
  }
  if(now-start<minute*${heat ? 10 : 1})requestAnimationFrame(tick)
  else post({frames,gpuBytes:look.bytes?.(),memory:performance.memory?.usedJSHeapSize??null,reloaded})
}
requestAnimationFrame(tick)
</script>`
}

type Io = { cwd: string; say(line: string): void; browser?(): Promise<Page> }
const install = 'Run npx playwright-core install chromium in the game folder to install a browser.'
function commitAt(cwd: string) {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
  } catch {
    return 'unversioned'
  }
}
export const measureCommand = {
  name: 'measure',
  tool: 'measure_frames',
  summary: 'Measure a fixed camera path locally or on a phone.',
  input,
  async run(options: Settings, io: Io): Promise<Result<string[]>> {
    const { route, local, duration, heat = false, tier, device = local ? 'local' : 'phone' } = options
    const host = local
      ? '127.0.0.1'
      : Object.values(networkInterfaces())
          .flat()
          .find((n) => n && !n.internal && n.family === 'IPv4')?.address
    const root = join(io.cwd, 'dist'),
      endpoint = '/' + randomUUID()
    let page: Page | undefined
    try {
      if (local) {
        if (!io.browser) throw Error(install)
        page = await io.browser().catch(() => {
          throw Error(install)
        })
      }
      if (!host) throw Error('Connect to the same network as the phone or use --local.')
      if (!existsSync(join(root, route, 'index.html'))) throw Error('Build the game and choose a measurement route.')
      const index = realpathSync(join(root, route, 'index.html'))
      if (!index.startsWith(realpathSync(root) + sep)) throw Error('Choose a route inside the game.')
      const result = Promise.withResolvers<z.infer<typeof report>>()
      const commit = commitAt(io.cwd)
      const columns = ['frameMs', 'resolutionScale', 'passMs']
      const name = device + '-' + tier + '-' + commit + '.json'
      await serve(
        root,
        async (origin) => {
          io.say(origin + route)
          const timer = setTimeout(
            () => result.reject(Error('No complete measurement received. Check the camera path and device.')),
            60000 + duration * (heat ? 10000 : 1000),
          )
          try {
            const [data] = await Promise.all([result.promise, page?.goto(origin + route)])
            const metrics = summary(data, duration, heat)
            const folder = join(io.cwd, 'measurements')
            if (!existsSync(folder)) mkdirSync(folder)
            if (!lstatSync(folder).isDirectory()) throw Error('Choose an unlinked measurements folder.')
            const temporary = join(folder, randomUUID())
            writeFileSync(
              temporary,
              JSON.stringify({ device, tier, commit, route, duration, heat, columns, ...data, ...metrics }) + '\n',
              { flag: 'wx' },
            )
            renameSync(temporary, join(folder, name))
            io.say(JSON.stringify(metrics))
          } finally {
            clearTimeout(timer)
          }
        },
        host,
        (request, response) => {
          if (new URL(request.url ?? '/', 'http://game').pathname === route) {
            const html = readFileSync(index, 'utf8')
            response.writeHead(200, { 'content-type': 'text/html' }).end(html + driver(options, endpoint))
            return true
          }
          if (request.url !== endpoint || request.method !== 'POST') return false
          let body = ''
          request.setEncoding('utf8')
          request.on('data', (part) => {
            body += part
            if (body.length > 8000000) request.destroy()
          })
          request.on('end', () => {
            try {
              const data = JSON.parse(body)
              if (data?.error === 'tier') result.reject(Error('Choose a tier supported by this device.'))
              else result.resolve(report.parse(data))
              response.writeHead(204).end()
            } catch {
              response.writeHead(400).end()
            }
          })
          return true
        },
      )
      return { ok: true, value: ['measurements/' + name] }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Check the measurement route.'
      return { ok: false, problems: [{ file: '', line: 0, message, fix: '' }] }
    } finally {
      await page?.close()
    }
  },
}
