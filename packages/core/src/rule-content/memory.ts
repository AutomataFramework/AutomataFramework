/** Keep this in state.game. A save needs only these three plain tables. */
export type RuleMemory = {
  qualities: Record<string, number | boolean>
  items: Record<string, number>
  fired: Record<string, number>
}
