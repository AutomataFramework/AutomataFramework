import type { Play } from '@automataframework/core'

export function usesDevelopment(play: Play) {
  return play.runs.some(([, inputs]) =>
    inputs.some((input) => input.commands?.some((command) => command.name.startsWith('develop.'))),
  )
}
