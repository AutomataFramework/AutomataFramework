export const toRgb = (text: string): [number, number, number] =>
  (text.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as [number, number, number]
function luminance([red, green, blue]: [number, number, number]): number {
  const [lightRed, lightGreen, lightBlue] = [red, green, blue].map((channel) => {
    const part = channel / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * lightRed + 0.7152 * lightGreen + 0.0722 * lightBlue
}
export const ratio = (first: [number, number, number], second: [number, number, number]): number => {
  const [lighter, darker] = [luminance(first), luminance(second)].toSorted((left, right) => right - left) as [
    number,
    number,
  ]
  return (lighter + 0.05) / (darker + 0.05)
}
