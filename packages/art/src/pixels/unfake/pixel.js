/**
 * pixel.js - A module for advanced pixel art optimization.
 * Handles intelligent scale detection, color quantization, and downscaling.
 */

import {
    morphologicalCleanup,
    jaggyCleaner,
    alphaBinarization,
    countColors,
    gcdArray,
    median,
    logger,
    finalizePixels,
    getPaletteFromImage,
    quantizeImage,
} from './utils.js';
import { runCoreOp, ensureCoreWorker, CORE_DS } from '../core.ts';
import { findOptimalCropOffset, cropImageData } from './cvfree.js';
import { tiledEdgeDetect, singleRegionEdgeDetect } from './edge-detect.js';

/**
 * Detects pixel art scale by analyzing color run lengths. This method is very reliable for
 * "clean" pixel art with uniform block sizes.
 * @param {ImageData} imgData - The input image data.
 * @returns {number} The detected scale factor (Greatest Common Divisor of run lengths).
 */
export function runsBasedDetect(imgData) {
    const { data, width, height } = imgData;
    const allRunLens = [];
    const scanRuns = (isHorizontal) => {
        const primaryDim = isHorizontal ? height : width;
        const secondaryDim = isHorizontal ? width : height;
        for (let i = 0; i < primaryDim; i++) {
            let currentRunLength = 1;
            for (let j = 1; j < secondaryDim; j++) {
                const idx1 = isHorizontal ? (i * width + j) * 4 : (j * width + i) * 4;
                const idx2 = isHorizontal ? idx1 - 4 : ((j - 1) * width + i) * 4;
                const isSamePixel = data[idx1] === data[idx2] && data[idx1 + 1] === data[idx2 + 1] && data[idx1 + 2] === data[idx2 + 2] && data[idx1 + 3] === data[idx2 + 3];
                if (isSamePixel) {
                    currentRunLength++;
                } else {
                    if (currentRunLength > 1) allRunLens.push(currentRunLength);
                    currentRunLength = 1;
                }
            }
            if (currentRunLength > 1) allRunLens.push(currentRunLength);
        }
    };
    scanRuns(true);
    scanRuns(false);
    if (allRunLens.length < 10) {
        return 1;
    }
    const detectedScale = gcdArray(allRunLens);
    logger.log(`Runs-based detection found scale: ${detectedScale}`);
    return Math.max(1, detectedScale);
}

/**
 * Edge-aware scale detection, single ROI (TypeScript core, JS canonical fallback).
 * @param {ImageData} imgData The input image data.
 * @returns {Promise<number>} The detected scale factor.
 */
export async function legacyEdgeAwareDetect(imgData) {
    if (await ensureCoreWorker()) {
        return runCoreOp('detectLegacy', { image: imgData });
    }
    return singleRegionEdgeDetect(imgData);
}

/**
 * Detects pixel art scale via tiled edge-aware algorithm (TypeScript core, JS canonical fallback).
 * @param {ImageData} imgData The input image data.
 * @returns {Promise<number>} The detected scale factor.
 */
export async function edgeAwareDetect(imgData) {
    if (imgData.width * imgData.height > 8_000_000) {
        logger.warn('Image > 8MP, using runs-based detection for performance.');
        return runsBasedDetect(imgData);
    }

    try {
        if (await ensureCoreWorker()) {
            const bestScale = await runCoreOp('detectTiled', { image: imgData });
            logger.log(`Edge-aware (TypeScript core) scale: ${bestScale}`);
            return bestScale;
        }
        const bestScale = tiledEdgeDetect(imgData);
        logger.log(`Edge-aware (JS canonical) scale: ${bestScale}`);
        return bestScale;
    } catch (error) {
        logger.error('Edge-aware detection failed:', error);
        return 1;
    }
}

async function coreDownscale(imgData, scale, methodId) {
    return runCoreOp('downscale', {
        image: imgData,
        scale,
        method: methodId,
    });
}


/**
 * Enhanced downscaling method using dominant color.
 * Prevents artifact colors by working with full colors (RGB)
 * rather than individual channels. Works with already quantized colors,
 * which guarantees using only colors from the original palette.
 * @param {ImageData} imgData - Source image data (already quantized).
 * @param {number} scale - Scale factor (same for H and V).
 * @param {number} threshold - Threshold for using dominant color (0.05 = 5%).
 * @returns {ImageData} Downscaled image.
 */
export function downscaleByDominantColor(imgData, scale, threshold = 0.15) {
    const targetW = Math.floor(imgData.width / scale);
    const targetH = Math.floor(imgData.height / scale);
    const outData = new Uint8ClampedArray(targetW * targetH * 4);
    const srcData = imgData.data;
    const srcWidth = imgData.width;

    for (let ty = 0; ty < targetH; ty++) {
        for (let tx = 0; tx < targetW; tx++) {
            const colorCounts = new Map();
            const alphaValues = [];
            const opaqueColorsForMean = [];

            // Scan scale x scale block once
            for (let dy = 0; dy < scale; dy++) {
                for (let dx = 0; dx < scale; dx++) {
                    const sx = tx * scale + dx;
                    const sy = ty * scale + dy;
                    if (sx >= srcWidth || sy >= imgData.height) continue;
                    const idx = (sy * srcWidth + sx) * 4;

                    const a = srcData[idx + 3];
                    alphaValues.push(a);

                    // Only consider opaque pixels for color determination
                    if (a > 128) {
                        const r = srcData[idx];
                        const g = srcData[idx + 1];
                        const b = srcData[idx + 2];
                        const colorInt = (r << 16) | (g << 8) | b;
                        colorCounts.set(colorInt, (colorCounts.get(colorInt) || 0) + 1);
                        opaqueColorsForMean.push(colorInt);
                    }
                }
            }

            const outIdx = (ty * targetW + tx) * 4;

            if (opaqueColorsForMean.length > 0) {
                let dominantColor = 0;
                let maxCount = 0;

                // Find the dominant color from our counts
                for (const [color, count] of colorCounts.entries()) {
                    if (count > maxCount) {
                        maxCount = count;
                        dominantColor = color;
                    }
                }

                let finalColor;
                // Use dominant color only if its frequency is above the threshold
                if (maxCount / opaqueColorsForMean.length >= threshold) {
                    finalColor = dominantColor;
                } else {
                    // Otherwise, fall back to the mean color of the block
                    const rSum = opaqueColorsForMean.reduce((sum, color) => sum + ((color >> 16) & 0xFF), 0);
                    const gSum = opaqueColorsForMean.reduce((sum, color) => sum + ((color >> 8) & 0xFF), 0);
                    const bSum = opaqueColorsForMean.reduce((sum, color) => sum + (color & 0xFF), 0);
                    const avgR = Math.round(rSum / opaqueColorsForMean.length);
                    const avgG = Math.round(gSum / opaqueColorsForMean.length);
                    const avgB = Math.round(bSum / opaqueColorsForMean.length);
                    finalColor = (avgR << 16) | (avgG << 8) | avgB;
                }

                // Write result
                outData[outIdx] = (finalColor >> 16) & 0xFF; // R
                outData[outIdx + 1] = (finalColor >> 8) & 0xFF;  // G
                outData[outIdx + 2] = finalColor & 0xFF;         // B
                outData[outIdx + 3] = median(alphaValues) > 128 ? 255 : 0; // Binary alpha
            } else {
                // If block is completely transparent, make pixel black and transparent
                outData[outIdx] = 0;
                outData[outIdx + 1] = 0;
                outData[outIdx + 2] = 0;
                outData[outIdx + 3] = 0;
            }
        }
    }

    return { data: outData, width: targetW, height: targetH };
}


/** Main image processing pipeline. */
export async function processImage({
    image,
    maxColors = 32,
    manualScale = /** @type {number|null} */ (null),
    detectMethod = 'edge', // 'edge' or 'runs'
    edgeDetectMethod = 'tiled', // 'tiled' or 'legacy'
    cleanup = { morph: false, jaggy: false },
    fixedPalette = /** @type {readonly string[]|null} */ (null),
    alphaThreshold = 128,
    snapGrid = true,
    elasticGrid = true,
    useCvFreeSnap = true,
}) {


    let current = image;
    const originalSize = [current.width, current.height];

    if (current.width > 8000 || current.height > 8000 || (current.width * current.height > 10_000_000)) {
        throw new Error(`Image too large: ${current.width}x${current.height}.`);
    }

    // 1. Pre-processing: Binarize alpha
    if (alphaThreshold !== null) {
        current = finalizePixels(alphaBinarization(current, alphaThreshold));
    }
    const originalForAdaptiveScale = current;

    // 2. Scale Detection
    let scale = 1;
    // Fractional cell grid {periodX, periodY, offsetX, offsetY, cellsX, cellsY}:
    // newer models resample an N-cell canvas to e.g. 2048 px (10.24 px/cell),
    // which no integer scale + snap can follow without drifting.
    let grid = null;
    let gridPhase = { x: 0, y: 0 };

    if (manualScale) {
        scale = Math.max(1, Array.isArray(manualScale) ? manualScale[0] : manualScale);
        logger.log(`Using manual scale: ${scale}`);
        if (!Number.isInteger(scale) && await ensureCoreWorker()) {
            grid = await runCoreOp('gridForScale', { image: current, scale });
        }
    } else {
        const detectionFn = {
            'runs': runsBasedDetect,
            'edge': edgeDetectMethod === 'legacy' ? legacyEdgeAwareDetect : edgeAwareDetect,
        }[detectMethod];

        const heuristicScale = await detectionFn(originalForAdaptiveScale);
        scale = heuristicScale;

        if (await ensureCoreWorker()) {
            grid = await runCoreOp('detectGrid', { image: originalForAdaptiveScale });
            if (grid) {
                scale = (grid.periodX + grid.periodY) / 2;
                logger.log(
                    `Fractional grid: ${grid.periodX.toFixed(4)} x ${grid.periodY.toFixed(4)} px/cell ` +
                    `(${grid.cellsX}x${grid.cellsY} cells; integer detector said ${heuristicScale}).`
                );
            }
        }
    }
    if (!grid && !Number.isInteger(scale)) {
        scale = Math.max(1, Math.round(scale));
    }

    // 2.4. Elastic grid: hand-drawn pixel art jitters its cells around the
    // scale (40..49 px columns at 43), so a fixed grid drifts half a cell
    // somewhere and doubles or drops a pixel. Where fitting the boundaries to
    // the drawn edges captures clearly more of them, sample those cells instead.
    let bounds = null;
    if (elasticGrid && scale >= 8 && await ensureCoreWorker()) {
        let base = grid;
        if (!base) {
            const off = await runCoreOp('cropOffset', { image: current, scale });
            base = { periodX: scale, periodY: scale, offsetX: off.x, offsetY: off.y };
        }
        bounds = await runCoreOp('elasticBounds', { image: current, grid: base });
        if (bounds) {
            const axes = ['x', 'y'].filter((_, i) => bounds.adapted[i]).join(' and ');
            logger.log(`Elastic grid on ${axes}: ${bounds.cellsX}x${bounds.cellsY} cells.`);
        }
    }
    if (scale <= 1) {
        logger.log('Scale is 1, skipping downscale and grid snapping.');
    }

    // 2.5. Snap to Grid (cv-free or OpenCV Sobel crop alignment).
    // A fractional grid carries its own phase — cells are sampled in place.
    if (snapGrid && scale > 1 && !grid && !bounds) {
        logger.log('Snapping to grid via auto-crop...');
        if (await ensureCoreWorker()) {
            const autoCrop = await runCoreOp('cropOffset', { image: current, scale });
            const cropX = (autoCrop.x + gridPhase.x) % scale;
            const cropY = (autoCrop.y + gridPhase.y) % scale;
            const newWidth = Math.floor((current.width - cropX) / scale) * scale;
            const newHeight = Math.floor((current.height - cropY) / scale) * scale;
            if (newWidth >= scale && newHeight >= scale) {
                current = cropImageData(current, cropX, cropY, newWidth, newHeight);
                logger.log(`Image cropped to: ${current.width} x ${current.height} (unfake-core)`);
            } else {
                logger.warn('Snapping skipped: resulting image would be too small.');
            }
        } else {
            const autoCrop = findOptimalCropOffset(current, scale);
            const cropX = (autoCrop.x + gridPhase.x) % scale;
            const cropY = (autoCrop.y + gridPhase.y) % scale;
            const newWidth = Math.floor((current.width - cropX) / scale) * scale;
            const newHeight = Math.floor((current.height - cropY) / scale) * scale;
            if (newWidth >= scale && newHeight >= scale) {
                current = cropImageData(current, cropX, cropY, newWidth, newHeight);
                logger.log(`Image cropped to: ${current.width} x ${current.height} (cv-free fallback)`);
            } else {
                logger.warn('Snapping skipped: resulting image would be too small.');
            }
        }
    }

    // 3. Optional Pre-Processing Cleanup
    if (cleanup.morph) {
        current = await morphologicalCleanup(current);
    }

    // 4. Color Quantization (before downscaling)
    const initialColors = countColors(current);
    const { quantized, colorsUsed } = await quantizeImage(current, maxColors, fixedPalette);
    current = quantized;

    // 5. Downscaling
    if (scale > 1) {
        if (bounds) {
            current = await runCoreOp('downscaleBounds', { image: current, bounds, method: CORE_DS.dominant });
        } else if (grid) {
            current = await runCoreOp('downscaleGrid', { image: current, grid, method: CORE_DS.dominant });
        } else {
            current = await coreDownscale(current, scale, CORE_DS.dominant);
        }
        current = finalizePixels(current);
    }

    // 6. Optional Post-Downscale Cleanup
    if (cleanup.jaggy) {
        current = jaggyCleaner(current);
    }

    if (!current?.width || !current?.height) {
        throw new Error("Processing resulted in an empty image.");
    }

    const palette = getPaletteFromImage(current);

    // Generate processing manifest
    const manifest = {
        original_size: originalSize,
        final_size: [current.width, current.height],
        processing_steps: {
            scale_detection: {
                method: detectMethod,
                edge_method: manualScale ? null : detectMethod === 'edge' ? edgeDetectMethod : null,
                detected_scale: scale,
                manual_scale: manualScale,
                grid: grid && {
                    period: [grid.periodX, grid.periodY],
                    offset: [grid.offsetX, grid.offsetY],
                    cells: [grid.cellsX, grid.cellsY],
                },
                elastic: bounds && {
                    adapted: bounds.adapted,
                    cells: [bounds.cellsX, bounds.cellsY],
                },
            },
            color_quantization: {
                max_colors: maxColors,
                initial_colors: initialColors,
                final_colors: colorsUsed,
                fixed_palette: fixedPalette ? fixedPalette.length : null
            },
            downscaling: {
                method: 'dominant',
                scale_factor: scale,
                applied: scale > 1
            },
            cleanup: {
                morphological: cleanup.morph,
                jaggy: cleanup.jaggy
            },
            alpha_processing: {
                threshold: alphaThreshold,
                binarized: alphaThreshold !== null
            },
            grid_snapping: {
                enabled: snapGrid,
                applied: snapGrid && scale > 1 && !grid && !bounds,
                cvfree: useCvFreeSnap,
                phase: gridPhase,
            }
        },
    };

    logger.log('Final manifest:', manifest);

    return {
        imageData: current,
        palette,
        manifest,
    };
}