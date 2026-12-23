/** The palettes, by the `palette` setting: Normal, then one for each colour that is hard to see. */
export const paletteNames = ['normal', 'red', 'green', 'blue'] as const
export const paletteCount = paletteNames.length

/**
 * The shell's own colours for each palette, laid over the theme's (Decorator). The shell's look is nearly all grey,
 * so only the focus ring and the players' colours change; a theme gives its own per palette under `palettes`.
 */
export const shellPalettes: Partial<Record<(typeof paletteNames)[number], { focus?: string; player?: string[] }>> = {
  red: { player: ['#0072b2', '#a86a00', '#3b0fb0', '#8f1d4f'] },
  green: { player: ['#0072b2', '#a86a00', '#3b0fb0', '#8f1d4f'] },
  blue: { focus: '#c2185b', player: ['#d55e00', '#007c7a', '#7c3aed', '#1f2937'] },
}
