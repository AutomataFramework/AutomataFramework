import type { Plugin } from 'vite'

export function definePlaytest(): Plugin {
  return {
    name: 'automata:playtest',
    config(config, { command }) {
      const enabled = command === 'serve' || process.env.AUTOMATA_PLAYTEST === '1'
      return { define: { AUTOMATA_PLAYTEST: config.define?.AUTOMATA_PLAYTEST ?? String(enabled) } }
    },
  }
}
