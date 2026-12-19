/** A frame makes one vibration, for the longest duration the game requested. */
export function buzzPhone(buzzes: number[], parts: { canBuzz: boolean; settings: { get(): { buzz: boolean } } }): void {
  const longest = Math.max(0, ...buzzes)
  if (longest > 0 && parts.canBuzz && parts.settings.get().buzz) globalThis.navigator?.vibrate?.(longest)
}
