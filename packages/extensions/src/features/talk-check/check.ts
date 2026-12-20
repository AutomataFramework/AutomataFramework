import type { Extension, PlacedProblem, Path } from '@automataframework/core'
import type { DialogueFile } from '../talk/schema.ts'
import { parameter, values } from '../../lib/check.ts'
export const check: NonNullable<Extension['check']> = {
  *customActions(file) {
    if (file.kind !== 'dialogue') return
    for (const [index, card] of (file.value as DialogueFile).cards.entries()) {
      for (const [position, line] of card.lines.entries()) {
        const path = ['cards', index, 'lines', position]
        for (const [number, action] of (line.then ?? []).entries())
          if (action.type === 'custom') yield { path: [...path, 'then', number], action }
        for (const [choice, option] of (line.choices ?? []).entries())
          for (const [number, action] of (option.then ?? []).entries())
            if (action.type === 'custom') yield { path: [...path, 'choices', choice, 'then', number], action }
      }
    }
  },
  action(name, params, files) {
    const dialogues = values<DialogueFile>(files, 'dialogue')
    if (name === 'talk.start' && !dialogues.some((file) => file.cards.some((card) => card.about === params.about)))
      return parameter('about', `No card is about "${params.about}".`, 'Use "about" from a listed dialogue card.')
    if (name === 'talk.open') {
      const file = dialogues.find((row) => row.id === params.file)
      if (!file) return parameter('file', `No dialogue file is named "${params.file}".`, 'Use a listed dialogue file.')
      if (!file.cards.some((card) => card.id === params.card))
        return parameter('card', `There is no card "${params.card}" in "${file.id}".`, 'Use a card from that file.')
    }
    return []
  },
  messages(file, written, language) {
    if (file.kind !== 'dialogue') return []
    const { problems, checkWord } = messageCheck(file.path, written, language)
    for (const [index, card] of (file.value as DialogueFile).cards.entries()) {
      for (const [position, line] of card.lines.entries()) {
        const path = ['cards', index, 'lines', position]
        if (line.speaker) checkWord([...path, 'speaker'], line.speaker, true)
        checkWord([...path, 'words'], line.words)
        for (const [number, choice] of (line.choices ?? []).entries())
          checkWord([...path, 'choices', number, 'words'], choice.words)
      }
    }
    return problems
  },
}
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
