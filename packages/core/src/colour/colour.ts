/**
 * Converts an sRGB channel to linear light.
 * @param channel - Encoded channel value.
 */
export const srgbToLinear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4

/**
 * Computes relative luminance from linear RGB channels.
 * @param red - Red component.
 * @param green - Green component.
 * @param blue - Blue component.
 */
export const brightness = (red: number, green: number, blue: number) => 0.2126 * red + 0.7152 * green + 0.0722 * blue

// Convert sRGB to Oklab so equal distances have a similar visual weight.
/**
 * Converts a hexadecimal colour to Oklab coordinates.
 * @param hex - Source colour in hexadecimal.
 */
export function oklab(hex: string) {
  const linear = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return srgbToLinear(value)
  }
  const red = linear(1),
    green = linear(3),
    blue = linear(5)
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ] as const
}
