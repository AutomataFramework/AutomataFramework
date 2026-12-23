/**
 * @fileoverview Shared utilities for pixel art and vector processing.
 * This file contains common functions used across the library for tasks like
 * image manipulation, color quantization, and mathematical calculations.
 */

import { runCoreOp } from '../core.ts';
import { morphologicalCleanupCvFree } from './cvfree.js';

let progressHandler = null;

/**
 * Register a UI callback for pipeline progress messages.
 * @param {((entry: { level: string, text: string }) => void)|null} handler
 */
export function setProgressHandler(handler) {
  progressHandler = handler;
}

function formatLogArgs(args) {
  return args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
}

function emitProgress(level, args) {
  if (!progressHandler) return;
  try {
    progressHandler({ level, text: formatLogArgs(args) });
  } catch {
    /* UI hook must not break pipeline */
  }
}

/**
 * Logger utility with debug control.
 */
export const logger = {
  _isEnabled: () => false,
  log: (...args) => {
    emitProgress('log', args);
    if (logger._isEnabled()) console.log('[unfake.js]', ...args);
  },
  warn: (...args) => {
    emitProgress('warn', args);
    if (logger._isEnabled()) console.warn('[unfake.js]', ...args);
  },
  error: (...args) => {
    emitProgress('error', args);
    console.error('[unfake.js]', ...args);
  },
};


// --- Image Processing and Cleanup --------------------------------------------

/**
 * Applies morphological cleanup to an image.
 * Uses OPEN to remove noise and CLOSE to fill small gaps.
 * @param {ImageData} imgData The input image data.
 * @returns {Promise<ImageData>} The cleaned image data.
 */
export async function morphologicalCleanup(imgData) {
  return morphologicalCleanupCvFree(imgData);
}

/**
 * Converts the alpha channel to binary (0 or 255) based on a threshold.
 * @param {ImageData} imgData The input image data.
 * @param {number} [threshold=128] Alpha threshold (0-255).
 * @returns {ImageData} The processed image data.
 */
export function alphaBinarization(imgData, threshold = 128) {
  const { data, width, height } = imgData;
  const out = new Uint8ClampedArray(data);

  for (let i = 3; i < out.length; i += 4) {
    out[i] = out[i] >= threshold ? 255 : 0;
  }

  return { data: out, width, height };
}

/**
 * Removes isolated diagonal pixels ("jaggies") from pixel art.
 * @param {ImageData} imgData The input image data.
 * @returns {ImageData} The processed image data.
 */
export function jaggyCleaner(imgData) {
  const { data, width, height } = imgData;
  const out = new Uint8ClampedArray(data);

  const get = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return null;
    const i = (y * width + x) * 4;
    return { r: out[i], g: out[i + 1], b: out[i + 2], a: out[i + 3] };
  };

  const set = (x, y, color) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = (y * width + x) * 4;
    Object.assign(out, [color.r, color.g, color.b, color.a], i);
  };

  const isOpaque = (p) => p?.a > 128;

  // Apply rule-based cleaning for orphaned diagonal pixels
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (!isOpaque(get(x, y))) continue;

      const N  = isOpaque(get(x, y - 1)), S  = isOpaque(get(x, y + 1));
      const E  = isOpaque(get(x + 1, y)), W  = isOpaque(get(x - 1, y));
      const NE = isOpaque(get(x + 1, y - 1)), NW = isOpaque(get(x - 1, y - 1));
      const SE = isOpaque(get(x + 1, y + 1)), SW = isOpaque(get(x - 1, y + 1));
      
      const opaqueOrth = N + S + E + W;
      const opaqueDiag = NE + NW + SE + SW;
      
      // Remove pixel if it has no orthogonal neighbors and only one diagonal one
      if (opaqueOrth === 0 && opaqueDiag === 1) {
        set(x, y, { r: 0, g: 0, b: 0, a: 0 });
      }
    }
  }

  return { data: out, width, height };
}

/**
 * Ensures final pixels have binary alpha and transparent pixels are black.
 * @param {ImageData} imgData The image to clean.
 * @returns {ImageData} The cleaned image.
 */
export function finalizePixels(imgData) {
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) {
      data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
    } else {
      data[i + 3] = 255;
    }
  }
  return imgData;
}

// --- Color and Palette -------------------------------------------------------

/**
 * Quantize with a free or a fixed palette.
 * @param {ImageData} imgData The input image data.
 * @param {number} maxColors The maximum number of colors.
 * @param {readonly string[]|null} [fixedPalette=null] Optional fixed palette.
 * @returns {Promise<{quantized: ImageData, colorsUsed: number, palette: object[]}>}
 */
export async function quantizeImage(imgData, maxColors, fixedPalette = null) {
    const r = await runCoreOp('quantize', { image: imgData, maxColors, fixedPalette });
    return {
        quantized: finalizePixels(r.quantized),
        colorsUsed: r.colorsUsed,
        palette: r.palette,
    };
}

/**
 * Counts the number of unique opaque colors in an ImageData object.
 * @param {ImageData} imgData The image data.
 * @returns {number} The count of unique colors.
 */
export function countColors(imgData) {
  const seen = new Set();
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 128) { // Count only opaque colors
      seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    }
    if (seen.size > 256) break; // Optimization for many-colored images
  }
  return seen.size;
}

/**
 * Extracts the unique colors from an ImageData object into an array of objects.
 * @param {ImageData} imgData The image data.
 * @returns {Array<{r: number, g: number, b: number, a: number}>} An array of color objects.
 */
export function getPaletteAsObjects(imgData) {
  const seen = new Set();
  const palette = [];
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
    if (a > 128) { // Count only opaque colors
      const key = `${r}|${g}|${b}|${a}`;
      if (!seen.has(key)) {
        seen.add(key);
        palette.push({ r, g, b, a });
      }
    }
  }
  return palette;
}

/**
 * Extracts the unique colors from an ImageData object into a hex palette.
 * @param {ImageData} imgData The image data.
 * @returns {string[]} An array of hex color strings (e.g., "#rrggbbaa").
 */
export function getPaletteFromImage(imgData) {
  const seen = new Set();
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    seen.add((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]);
  }
  const toHex = val => val.toString(16).padStart(2, '0');
  return Array.from(seen).map(key => {
    const r = (key >>> 24);
    const g = (key >>> 16) & 0xFF;
    const b = (key >>> 8) & 0xFF;
    const a = key & 0xFF;
    return `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(a)}`;
  });
}

// --- Scaling and Resampling --------------------------------------------------

/**
 * Detects pixel grid scale from a signal using peak analysis.
 * @param {number[]} signal An array of numbers representing e.g., gradient profile.
 * @returns {number} The detected scale factor (at least 1).
 */
export function detectScale(signal) {
  if (signal.length < 3) return 1;

  const meanVal = signal.reduce((a, b) => a + b, 0) / signal.length;
  const std = Math.sqrt(signal.reduce((a, b) => a + (b - meanVal) ** 2, 0) / signal.length);
  const threshold = meanVal + 1.5 * std;

  const peaks = [];
  for (let i = 1; i < signal.length - 1; i++) {
    if (signal[i] > threshold && signal[i] > signal[i - 1] && signal[i] > signal[i + 1]) {
      // Ensure peaks are spaced out
      if (peaks.length === 0 || i - peaks[peaks.length - 1] > 2) {
          peaks.push(i);
      }
    }
  }

  if (peaks.length <= 2) {
    logger.log('detectScale: Not enough peaks found, returning 1.');
    return 1;
  }

  const spacings = peaks.slice(1).map((p, i) => p - peaks[i]);
  logger.log(`detectScale: Found ${peaks.length} peaks, spacings: [${spacings}]`);
  
  // Heuristic: if most spacings are close to the median, use the median.
  const medianSpacing = median(spacings);
  const closeSpacings = spacings.filter(s => Math.abs(s - medianSpacing) <= 2);
  
  if (closeSpacings.length / spacings.length > 0.7) {
    logger.log(`detectScale: Using median spacing: ${medianSpacing}`);
    return Math.round(medianSpacing);
  }

  // Otherwise, return the mode as a fallback.
  const modeSpacing = mode(spacings);
  logger.log(`detectScale: Using fallback mode spacing: ${modeSpacing}`);
  return modeSpacing > 1 ? modeSpacing : 1;
}

// --- Math Helpers ------------------------------------------------------------

export const median = (arr) => {
  if (arr.length === 0) return 0;
  const mid = Math.floor(arr.length / 2);
  const sorted = [...arr].sort((a, b) => a - b);
  return arr.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export const mode = (arr) => {
  if (arr.length === 0) return 0;
  const counts = {};
  let max = 0, res = arr[0];
  for (const v of arr) {
    counts[v] = (counts[v] || 0) + 1;
    if (counts[v] > max) {
      max = counts[v];
      res = v;
    }
  }
  return res;
};

export const mean = (arr) => {
  if (arr.length === 0) return 0;
  return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
};

/**
 * Uses dominant color if frequent enough, otherwise falls back to the mean.
 * @param {number[]} arr Array of color values.
 * @param {number} [threshold=0.05] Frequency threshold for dominant color (0-1).
 * @returns {number} The aggregated color value.
 */
export function dominantOrMean(arr, threshold = 0.05) {
  if (arr.length === 0) return 0;
  const freq = {};
  arr.forEach(v => freq[v] = (freq[v] || 0) + 1);
  
  const [dominant, count] = Object.entries(freq).reduce(
    (best, cur) => (cur[1] > best[1] ? cur : best),
    [null, 0]
  );
  
  if (dominant !== null && count / arr.length >= threshold) {
    return +dominant;
  }
  return mean(arr);
}

/**
 * Calculates the Greatest Common Divisor (GCD) of an array of numbers.
 * @param {number[]} arr The array of numbers.
 * @returns {number} The GCD of the array.
 */
export function gcdArray(arr) {
  if (!arr.length) return 1;
  let result = arr[0];
  for (let i = 1; i < arr.length; i++) {
    result = gcd(result, arr[i]);
    if (result === 1) return 1; // Early exit
  }
  return result;
}

/**
 * Calculates the GCD of two numbers using the Euclidean algorithm.
 */
function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
}

/**
 * Multiplies two 2x2 matrices (a * b).
 * @param {number[][]} a First matrix.
 * @param {number[][]} b Second matrix.
 * @returns {number[][]} The resulting matrix.
 */
export function multiply2x2(a, b) {
  const [a00, a01] = a[0];
  const [a10, a11] = a[1];
  const [b00, b01] = b[0];
  const [b10, b11] = b[1];
  return [
      [a00 * b00 + a01 * b10, a00 * b01 + a01 * b11],
      [a10 * b00 + a11 * b10, a10 * b01 + a11 * b11]
  ];
} 