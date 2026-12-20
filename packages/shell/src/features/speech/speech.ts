/** Says words out loud. The browser's own voice by default; a test hands in its own. */
export type Speaker = { say(words: string, language: string): void }

/** The browser's voice: a new line stops the one before, so the newest thing is what is heard. Nothing without one. */
export function browserSpeaker(): Speaker | undefined {
  const voice = globalThis.speechSynthesis
  if (!voice || typeof SpeechSynthesisUtterance === 'undefined') return undefined
  return {
    say(words, language): void {
      voice.cancel()
      const line = new SpeechSynthesisUtterance(words)
      line.lang = language
      voice.speak(line)
    },
  }
}
