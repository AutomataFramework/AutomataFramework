export type GameScreen = { type: string; id: string; player: number }

export type Difficulty = {
  format: 1
  kind: 'difficulty'
  id: string
  default: string
  levels: { id: string; name: string; says?: string | undefined }[]
}
