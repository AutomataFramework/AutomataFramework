// The card's words, in the shell's six languages. Not in the shell's message files, which every game carries: the card
// shows only while a game is being made, so its words reach the page only in `live.js` (step 9 criterion 8).
const words = {
  en: {
    fileHasMistake: 'A file has a mistake',
    fileAndLine: '{file}, line {line}',
    keepsLastGoodFile: 'The game keeps the last good file.',
    close: 'Close',
  },
  es: {
    fileHasMistake: 'Un archivo tiene un error',
    fileAndLine: '{file}, línea {line}',
    keepsLastGoodFile: 'El juego sigue con el último archivo bueno.',
    close: 'Cerrar',
  },
  pt: {
    fileHasMistake: 'Um arquivo tem um erro',
    fileAndLine: '{file}, linha {line}',
    keepsLastGoodFile: 'O jogo continua com o último arquivo bom.',
    close: 'Fechar',
  },
  ja: {
    fileHasMistake: 'ファイルにまちがいがあります',
    fileAndLine: '{file}、{line} 行目',
    keepsLastGoodFile: 'ゲームは最後の正しいファイルを使い続けます。',
    close: '閉じる',
  },
  zh: {
    fileHasMistake: '有一个文件出错了',
    fileAndLine: '{file}，第 {line} 行',
    keepsLastGoodFile: '游戏会继续使用上一个正确的文件。',
    close: '关闭',
  },
  ko: {
    fileHasMistake: '파일에 실수가 있어요',
    fileAndLine: '{file}, {line}번째 줄',
    keepsLastGoodFile: '게임은 마지막으로 올바른 파일을 계속 써요.',
    close: '닫기',
  },
} as const

export type LiveWord = keyof (typeof words)['en']
export const liveLanguages = Object.keys(words)

/** One of the card's words in `language` (English when the shell has no such language), with its `{name}`s filled. */
export function liveWord(language: string, name: LiveWord, inputs: Record<string, string | number> = {}): string {
  const own = words[language.toLowerCase().slice(0, 2) as keyof typeof words] ?? words.en
  return own[name].replaceAll(/\{(\w+)\}/g, (whole, key: string) => String(inputs[key] ?? whole))
}
