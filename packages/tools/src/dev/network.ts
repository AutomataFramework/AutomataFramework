import { spawn } from 'node:child_process'
import { accessSync, constants } from 'node:fs'
import { createServer, isIPv4 } from 'node:net'
import { delimiter, join } from 'node:path'

export const maxTcpPort = 65_535
const tunnelAddressTimeoutMs = 30_000

type Interfaces = Record<string, Array<{ family: string; internal: boolean; address: string }> | undefined>
const usable = (ip: string) => isIPv4(ip) && !/^(?:127\.|169\.254\.|0\.)/.test(ip)
export function lanAddress(interfaces: Interfaces, override?: string) {
  if (override && usable(override)) return override
  if (!override)
    for (const [name, addresses] of Object.entries(interfaces)) {
      if (
        /docker|wsl|virtual|vethernet|veth|vmware|vmnet|vbox|hyper-v|^br-|^virbr|loopback|tailscale|zerotier|^tun|^tap/i.test(
          name,
        )
      )
        continue
      const entry = addresses?.find((item) => item.family === 'IPv4' && !item.internal && usable(item.address))
      if (entry) return entry.address
    }
  throw new Error('Give --host the IPv4 address of this machine on the local network.')
}

export async function availablePort(first: number, host: string, strict: boolean) {
  for (let port = first; port <= maxTcpPort; port++) {
    // oxlint-disable-next-line no-await-in-loop -- Probe the next port only if this one is in use.
    const free = await new Promise<boolean>((resolve, reject) => {
      const probe = createServer()
      probe.once('error', (error) => {
        if ('code' in error && error.code === 'EADDRINUSE' && !strict) resolve(false)
        else reject(error)
      })
      probe.listen(port, host, () => probe.close(() => resolve(true)))
    })
    if (free) return port
  }
  throw new Error('Choose another port with --port.')
}

export function tunnelAddress(output: string) {
  return output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=\s|$)/i)?.[0]
}

export function executable(path: string, name: string) {
  for (const directory of path.split(delimiter)) {
    if (!directory) continue
    const file = join(directory, process.platform === 'win32' ? name + '.exe' : name)
    try {
      accessSync(file, constants.X_OK)
      return file
    } catch {
      continue
    }
  }
  return undefined
}

export function cloudflared(path: string) {
  const file = executable(path, 'cloudflared')
  if (file) return file
  throw new Error(
    'Install cloudflared from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ and add it to PATH to use --tunnel.',
  )
}

export function openTunnel(file: string, port: number, start = spawn) {
  const child = start(file, ['tunnel', '--url', `http://127.0.0.1:${port}`], { windowsHide: true })
  const stop = () => {
    process.off('exit', stop)
    child.kill()
  }
  process.once('exit', stop)
  return new Promise<{ origin: string; stop: () => void }>((resolve, reject) => {
    const timeout = setTimeout(() => {
      stop()
      reject(new Error('Timed out waiting for a Quick Tunnel address.'))
    }, tunnelAddressTimeoutMs)
    child.once('error', (error) => {
      clearTimeout(timeout)
      process.off('exit', stop)
      reject(error)
    })
    child.once('exit', () => {
      clearTimeout(timeout)
      process.off('exit', stop)
      reject(new Error('cloudflared stopped before returning a Quick Tunnel address.'))
    })
    for (const stream of [child.stdout, child.stderr]) {
      let output = ''
      stream.on('data', (chunk) => {
        output = (output + String(chunk)).slice(-8192)
        const origin = tunnelAddress(output)
        if (origin) {
          clearTimeout(timeout)
          resolve({ origin, stop })
        }
      })
    }
  })
}
