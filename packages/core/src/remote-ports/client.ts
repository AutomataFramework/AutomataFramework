import type { Json } from '../lib/json.ts'
import { checkSize, type RemotePort } from './port.ts'

type Listener = (value: Json) => void
export type RemoteAnswer = { readonly value: Json; readonly bytes: readonly ArrayBuffer[] }
/** Provides the client side of a remote inspection connection. */
export type RemoteClient = {
  call(method: string, params?: Json): Promise<Json>
  callForBytes(method: string, params?: Json): Promise<RemoteAnswer>
  on(topic: string, listener: Listener): () => void
  close(): void
}

/**
 * Connects an inspection client to a remote endpoint.
 * @param port - Transport for inspection messages.
 */
export function connectRemote(port: RemotePort): RemoteClient {
  let next = 0
  let closed = false
  const pending = new Map<number, { resolve(answer: RemoteAnswer): void; reject(reason: Error): void }>()
  const listeners = new Map<string, Set<Listener>>()
  const stop = port.onMessage((text, bytes) => {
    let reply
    try {
      checkSize(text)
      reply = JSON.parse(text)
    } catch {
      port.close()
      return
    }
    if (reply?.jsonrpc !== '2.0') return
    if (reply.method) {
      for (const receive of listeners.get(reply.method) ?? []) receive(reply.params)
      return
    }
    const request = pending.get(reply.id)
    pending.delete(reply.id)
    if (reply.error) request?.reject(Object.assign(Error(reply.error.message), { code: reply.error.code }))
    else request?.resolve({ value: reply.result, bytes })
  })
  port.onClose(() => {
    closed = true
    stop()
    for (const request of pending.values()) request.reject(Error('Remote connection closed.'))
    pending.clear()
    listeners.clear()
  })
  function callForBytes(method: string, params?: Json): Promise<RemoteAnswer> {
    return new Promise((resolve, reject) => {
      if (closed) throw Error('Remote connection closed.')
      const id = ++next
      pending.set(id, { resolve, reject })
      try {
        const text = JSON.stringify({ jsonrpc: '2.0', id, method, params })
        checkSize(text)
        port.send(text)
      } catch (error) {
        pending.delete(id)
        reject(error)
      }
    })
  }
  function subscribe(topic: string, active: boolean) {
    if (!closed) port.send(JSON.stringify({ jsonrpc: '2.0', method: 'remote.listen', params: { topic, active } }))
  }
  return {
    callForBytes,
    call: async (method, params) => (await callForBytes(method, params)).value,
    on(topic, listener) {
      const group = listeners.get(topic) ?? new Set()
      listeners.set(topic, group)
      group.add(listener)
      if (group.size === 1) subscribe(topic, true)
      return () => {
        if (group.delete(listener) && !group.size) subscribe(topic, false)
      }
    },
    close: () => port.close(),
  }
}
