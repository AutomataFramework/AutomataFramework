export type Speaker = { say(words: string, language: string, done?: () => void): void; stop(): void }
export type SpeechKind = 'menu' | 'talk' | 'game'
type Line = { words: string; kind: SpeechKind }

export function browserSpeaker(): Speaker | undefined {
  const voice = globalThis.speechSynthesis
  if (!voice || typeof SpeechSynthesisUtterance === 'undefined') return undefined
  return {
    stop: () => voice.cancel(),
    say(words, language, done) {
      const line = new SpeechSynthesisUtterance(words)
      line.lang = language
      if (done) {
        line.addEventListener('end', done)
        line.addEventListener('error', done)
      }
      voice.speak(line)
    },
  }
}

export function createSpeech(speaker: Speaker | undefined, language: () => string) {
  let current: Line | undefined
  let waiting: Line[] = []
  function play() {
    if (current) return
    const line = waiting.shift()
    if (!line) return
    current = line
    speaker?.say(line.words, language(), () => {
      if (current !== line) return
      current = undefined
      play()
    })
  }
  function interrupt() {
    if (!current) return
    current = undefined
    speaker?.stop()
  }
  function stop() {
    waiting = []
    interrupt()
  }
  return {
    stop,
    say(words: string, kind: SpeechKind) {
      if (!speaker || !words) return
      if (kind === 'menu') stop()
      if (kind === 'talk') {
        waiting = waiting.filter((line) => line.kind !== 'talk')
        if (current?.kind === 'talk') interrupt()
        waiting.unshift({ words, kind })
      } else waiting.push({ words, kind })
      if (waiting.filter((line) => line.kind === 'game').length > 3)
        waiting.splice(
          waiting.findIndex((line) => line.kind === 'game'),
          1,
        )
      play()
    },
  }
}
