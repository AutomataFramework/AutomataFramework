import { gameTick } from '../numbers/timers.ts'
import type { Json, Renderer } from '../engine/types.ts'
import { activeSession, methods } from './methods.ts'
import { checkSize, type RemotePort } from '../remote-ports/port.ts'
import type { RemoteAnswer } from '../remote-ports/client.ts'

/**
 * Serves remote inspection requests for a renderer.
 * @param renderer - Renderer being inspected.
 * @param port - Transport carrying requests.
 */
export function serveRemote(renderer: Renderer, port: RemotePort): () => void {
  if (!renderer.development) throw Error('Remote inspection requires a development build.')
  let current: ReturnType<typeof methods> | undefined
  let stopSamples: (() => void) | undefined
  let logging = false
  let closed = false
  function send(fields: object, bytes?: readonly ArrayBuffer[]) {
    if (closed) return
    const text = JSON.stringify({ jsonrpc: '2.0', ...fields })
    checkSize(text)
    port.send(text, bytes)
  }
  function allowed(action: 'read' | 'write') {
    try {
      return port.guard?.(action) === true
    } catch {
      return false
    }
  }
  function notify(method: string, params: Json) {
    if (allowed('read')) send({ method, params })
  }
  const publish = (sample: Json) => notify('develop.monitors', sample)
  function listen(active: boolean) {
    stopSamples?.()
    stopSamples = undefined
    if (!active) return
    const { listeners } = activeSession(renderer).samples
    listeners.add(publish)
    stopSamples = () => {
      listeners.delete(publish)
      activeSession(renderer).samples.listeners.delete(publish)
    }
  }
  async function receive(text: string) {
    let id: string | number | null | undefined = null
    function fail(code: number, message: string) {
      if (id !== undefined) send({ id, error: { code, message } })
    }
    try {
      checkSize(text)
      const request = JSON.parse(text)
      if (request?.jsonrpc !== '2.0' || typeof request.method !== 'string') return fail(-32600, 'Invalid Request')
      const { method, params } = request
      id = request.id
      const write = method === 'content.submit' || method === 'content.undo'
      if (!allowed(write ? 'write' : 'read')) return fail(-32001, 'Remote access refused.')
      if (method === 'remote.listen') {
        if (params.topic === 'develop.monitors') listen(params.active)
        return
      }
      if (method === 'log.subscribe') {
        logging = params !== false
        if (id !== undefined) send({ id, result: logging })
        return
      }
      if (current?.simulation !== activeSession(renderer).simulation) {
        current?.close()
        current = methods(renderer, () => allowed('write'))
        if (stopSamples) listen(true)
      }
      const { table } = current
      if (!Object.hasOwn(table, method)) return fail(-32601, 'Method not found')
      const result = await table[method as keyof typeof table](params as never)
      if (id === undefined) return
      if (method === 'render.capture') {
        const answer = result as RemoteAnswer
        send({ id, result: answer.value }, answer.bytes)
      } else send({ id, result: result ?? null })
      if (logging) notify('log', { method, tick: gameTick(activeSession(renderer).simulation.state) })
    } catch (error) {
      if (error instanceof SyntaxError) fail(-32700, 'Parse error')
      else fail(-32602, error instanceof Error ? error.message : 'Invalid params')
    }
  }
  const stop = port.onMessage((text) => void receive(text))
  port.onClose(() => {
    closed = true
    stop()
    stopSamples?.()
    current?.close()
  })
  return () => port.close()
}
