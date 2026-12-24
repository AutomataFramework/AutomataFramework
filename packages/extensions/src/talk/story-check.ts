import type { PlacedProblem, Path } from '@automataframework/core'
export function messageCheck(file: string, written: ReadonlySet<string>, language: string) {
  const problems: PlacedProblem[] = []
  function checkWord(path: Path, word: string, speaker = false) {
    if (written.has(word)) return
    problems.push({
      file,
      path,
      message: `The ${speaker ? 'speaker' : 'message'} "${word}" is not in the game's messages.`,
      fix: speaker
        ? `Add the speaker's name to messages/${language}.json.`
        : `Add it to messages/${language}.json, or use a message that is there.`,
    })
  }
  return { problems, checkWord }
}
