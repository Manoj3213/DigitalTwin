import type { SoilImageFeatures } from '../../shared/types';

/**
 * Genuine pixel-buffer Computer Vision feature extraction on HTML5 Canvas.
 * Resizes uploaded or sample image to 128x128 and computes color, saturation,
 * iron-oxide redness index, local texture contrast, and Sobel edge granularity.
 */
export async function extractSoilFeaturesFromUrl(
  imageSrc: string
): Promise<SoilImageFeatures> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image for analysis'));
    el.src = imageSrc;
  });

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas unavailable');
  }

  // Center-crop to square and sample interior 85% to reduce container/ruler borders
  const minDim = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = ((img.naturalWidth || img.width) - minDim) / 2 + minDim * 0.08;
  const sy = ((img.naturalHeight || img.height) - minDim) / 2 + minDim * 0.08;
  const sw = minDim * 0.84;

  ctx.drawImage(img, sx, sy, sw, sw, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const nPixels = size * size;
  const gray = new Float32Array(nPixels);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumSat = 0;

  for (let i = 0; i < nPixels; i++) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    sumR += r;
    sumG += g;
    sumB += b;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sumSat += maxC === 0 ? 0 : (maxC - minC) / maxC;
    gray[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  const meanR = sumR / nPixels;
  const meanG = sumG / nPixels;
  const meanB = sumB / nPixels;
  const brightness = (0.299 * meanR + 0.587 * meanG + 0.114 * meanB) / 255;
  const rednessIndex = meanR - (meanG + meanB) / 2;
  const saturation = sumSat / nPixels;

  // Local texture contrast & Sobel gradient energy
  let contrastSum = 0;
  let edgeSum = 0;
  let count = 0;

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x;
      const gx =
        -gray[i - size - 1] +
        gray[i - size + 1] -
        2 * gray[i - 1] +
        2 * gray[i + 1] -
        gray[i + size - 1] +
        gray[i + size + 1];
      const gy =
        -gray[i - size - 1] -
        2 * gray[i - size] -
        gray[i - size + 1] +
        gray[i + size - 1] +
        2 * gray[i + size] +
        gray[i + size + 1];

      const grad = Math.sqrt(gx * gx + gy * gy);
      edgeSum += grad;

      const localDiff =
        Math.abs(gray[i] - gray[i + 1]) + Math.abs(gray[i] - gray[i + size]);
      contrastSum += localDiff;
      count++;
    }
  }

  const textureContrast = Math.min(1, (contrastSum / Math.max(1, count)) * 5.2);
  const edgeGranularity = Math.min(1, (edgeSum / Math.max(1, count)) * 1.45);

  return {
    meanR: Number(meanR.toFixed(1)),
    meanG: Number(meanG.toFixed(1)),
    meanB: Number(meanB.toFixed(1)),
    brightness: Number(brightness.toFixed(3)),
    rednessIndex: Number(rednessIndex.toFixed(1)),
    saturation: Number(saturation.toFixed(3)),
    textureContrast: Number(textureContrast.toFixed(3)),
    edgeGranularity: Number(edgeGranularity.toFixed(3)),
  };
}
