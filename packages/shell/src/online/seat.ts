import type { Address } from './transport.ts'

export function seatTokens(game: string | undefined, address?: Address) {
  const relay = address?.sameBrowser ? ['channel', address.channel] : ['server', address?.server]
  const key = (code: string) => 'automata.seat.' + JSON.stringify([game, ...relay, code])
  return {
    read(code: string) {
      if (!game) return
      try {
        const token = globalThis.sessionStorage?.getItem(key(code))
        if (token && token.length <= 64) return token
      } catch {
        // A tab can play without storage, but cannot recover a seat after reload.
      }
    },
    save(code: string, token?: string) {
      if (!game) return
      try {
        if (token) globalThis.sessionStorage?.setItem(key(code), token)
        else globalThis.sessionStorage?.removeItem(key(code))
      } catch {
        // Storage can be blocked or full.
      }
    },
  }
}
