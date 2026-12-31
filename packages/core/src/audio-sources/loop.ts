import type { SoundFile } from '../audio-content/sound.ts'

export function setLoop(node: AudioBufferSourceNode, loop?: SoundFile['loop']) {
  node.loop = true
  if (loop && node.buffer && loop.end <= node.buffer.duration) {
    node.loopStart = loop.start
    node.loopEnd = loop.end
  }
}
