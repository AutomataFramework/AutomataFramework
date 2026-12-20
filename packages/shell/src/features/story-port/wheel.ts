import type { SelectFile } from '../game-formats/formats.ts'
import type { GamePort } from '../host/host.ts'
import type { commandFeed } from '../play-input/commands.ts'
export function wheelControl(
  feed: ReturnType<typeof commandFeed>,
  screens: Pick<GamePort, 'holders'>,
  signal: (name: string) => void,
) {
  let spinning = false
  let wheelSpeed = 1

  function wheel(player?: number, options?: SelectFile['wheel']) {
    if (!spinning && options) signal('wheel')
    spinning = !!options
    feed.wheel(player)
    screens.holders.set('wheel', options?.play === 'hold')
    wheelSpeed = options && options.play !== 'hold' ? (options.speed ?? 25) / 100 : 1
  }
  return { wheel, speed: () => wheelSpeed }
}
