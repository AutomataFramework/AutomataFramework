import type { Problem } from '@automataframework/core'

const messages = {
  en: [
    'The player limits do not fit.',
    'Use whole numbers from 1 to 4 with least no higher than most.',
    'Players need a place to join.',
    'Add a state with "screen": "join".',
    'The join state "{name}" needs a "{event}" destination.',
    'Add "{event}" to its "on".',
  ],
  es: [
    'Los límites de jugadores no son válidos.',
    'Usa enteros del 1 al 4 con least menor o igual que most.',
    'Falta una pantalla para unirse.',
    'Añade un estado con "screen": "join".',
    'Al estado "{name}" le falta el destino de "{event}".',
    'Añade "{event}" a "on".',
  ],
  pt: [
    'Os limites de jogadores são inválidos.',
    'Use inteiros de 1 a 4 com least menor ou igual a most.',
    'Falta uma tela para entrar.',
    'Adicione um estado com "screen": "join".',
    'Falta o destino de "{event}" no estado "{name}".',
    'Adicione "{event}" a "on".',
  ],
  ja: [
    'プレイヤー数の範囲が正しくありません。',
    '1 から 4 の整数で least を most 以下にしてください。',
    '参加画面がありません。',
    '"screen": "join" の状態を追加してください。',
    '状態「{name}」に「{event}」の移動先がありません。',
    '「on」に「{event}」を追加してください。',
  ],
  ko: [
    '플레이어 수 범위가 잘못되었습니다.',
    '1에서 4 사이의 정수를 쓰고 least를 most 이하로 설정하세요.',
    '참가 화면이 없습니다.',
    '"screen": "join" 상태를 추가하세요.',
    '"{name}" 상태에 "{event}"의 이동 대상이 없습니다.',
    '"on"에 "{event}"를 추가하세요.',
  ],
  zh: [
    '玩家人数范围无效。',
    '请使用 1 到 4 的整数，least 不能大于 most。',
    '缺少加入画面。',
    '请添加一个包含 "screen": "join" 的状态。',
    '状态“{name}”缺少“{event}”的目标。',
    '请在“on”中添加“{event}”。',
  ],
} as const

export function playerWords(env: Record<string, string | undefined>) {
  const language = (env.LC_ALL || env.LC_MESSAGES || env.LANG || 'en').slice(0, 2)
  const [limits, bounds, join, add, missing, target] = messages[language as keyof typeof messages] ?? messages.en
  return {
    limits,
    bounds,
    join,
    add,
    exit: (name: string, event: string) => missing.replace('{name}', name).replace('{event}', event),
    target: (event: string) => target.replace('{event}', event),
    // The shell schema can reject the flow before the checks across files run.
    schema(problem: Problem): Problem {
      if (limits === messages.en[0] || !problem.file.startsWith('public/screens/')) return problem
      const field = /^"(least|most|players)"/.exec(problem.message)?.[0]
      return field ? { ...problem, message: `${field}: ${limits}`, fix: bounds } : problem
    },
  }
}
